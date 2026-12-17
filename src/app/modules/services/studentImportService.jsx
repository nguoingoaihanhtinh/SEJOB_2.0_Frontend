import api from "../AxiosInstance";

// BE: src/routes/admin.route.ts + src/services/student_import.service.ts
// The upload creates the accounts straight away (no preview step). Columns: email, first_name, last_name,
// phone_number, location, skills. Emails must end with @gm.uit.edu.vn. At most 500 rows, 3 MB, .xlsx or .csv.
const apiBaseUrl = "/api/admin/students/import";

const errorMessage = (error) => error.response?.data?.message || error.message || "Import failed";

const saveBlob = (blob, fileName) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
};

// Downloads the BE's .xlsx template.
export const downloadStudentImportTemplate = async () => {
  try {
    const response = await api.get(`${apiBaseUrl}/template`, { responseType: "blob" });
    saveBlob(response.data, "uit-students-import-template.xlsx");
  } catch (error) {
    throw new Error(errorMessage(error));
  }
};

// Uploads the file and creates the accounts.
// Response data: { summary: { totalRows, createdCount, skippedCount, failedCount },
//   results: [{ row, email, first_name, last_name, temporary_password, status: "created"|"skipped"|"failed", reason }],
//   fileName, resultFileBase64 }  // the result workbook includes the temporary passwords
export const importStudents = async (file) => {
  try {
    const formData = new FormData();
    formData.append("file", file);
    const response = await api.post(apiBaseUrl, formData, { params: { format: "json" } });
    return response.data.data;
  } catch (error) {
    throw new Error(errorMessage(error));
  }
};

// Saves the result workbook (with temporary passwords) returned by importStudents.
export const saveImportResultFile = ({ fileName, resultFileBase64 }) => {
  const bytes = Uint8Array.from(atob(resultFileBase64), (c) => c.charCodeAt(0));
  saveBlob(
    new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    fileName || "student-import-result.xlsx",
  );
};

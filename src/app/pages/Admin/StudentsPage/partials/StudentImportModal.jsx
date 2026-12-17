import { useState } from "react";
import { Alert, Modal, Table, Tag, Upload } from "antd";
import { Download, FileSpreadsheet } from "lucide-react";
import {
  downloadStudentImportTemplate,
  importStudents,
  saveImportResultFile,
} from "@/modules/services/studentImportService";
import { SCHOOL_EMAIL_DOMAIN } from "src/settings/localVar";

const ACCEPT = ".xlsx,.csv";
const MAX_SIZE_MB = 3;
const COLUMNS = "email, first_name, last_name, phone_number, location, skills";

const STATUS_COLOR = { created: "green", skipped: "orange", failed: "red" };

const resultColumns = [
  { title: "Row", dataIndex: "row", width: 64, align: "center" },
  { title: "Name", key: "name", render: (_, r) => `${r.last_name || ""} ${r.first_name || ""}`.trim() || "—" },
  { title: "Email", dataIndex: "email", render: (v) => v || "—" },
  { title: "Result", dataIndex: "status", render: (v) => <Tag color={STATUS_COLOR[v]}>{v}</Tag> },
  { title: "Temporary password", dataIndex: "temporary_password", render: (v) => (v ? <code>{v}</code> : "—") },
  { title: "Note", dataIndex: "reason", render: (v, r) => (r.status === "created" ? "" : v) },
];

/**
 * Admin: import faculty students from an .xlsx/.csv file. The BE creates the accounts on upload and returns
 * each new student's temporary password; the admin downloads the result file and hands the passwords out.
 */
export default function StudentImportModal({ open, onClose, onImported }) {
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const reset = () => {
    setFile(null);
    setResult(null);
    setError("");
  };

  const handleClose = () => {
    if (loading) return;
    // Closing hides the passwords for good; they are only in the downloaded file after this.
    if (result?.summary?.createdCount > 0 && !result.saved) {
      Modal.confirm({
        title: "Close without downloading?",
        content: "The temporary passwords are shown only once. Download the result file first if you have not.",
        okText: "Close anyway",
        cancelText: "Go back",
        onOk: () => {
          reset();
          onClose();
        },
      });
      return;
    }
    reset();
    onClose();
  };

  const pickFile = (picked) => {
    setError("");
    if (picked.size > MAX_SIZE_MB * 1024 * 1024) {
      setError(`The file is larger than ${MAX_SIZE_MB} MB.`);
      return false;
    }
    setFile(picked);
    return false; // keep antd Upload from uploading on its own
  };

  const handleImport = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await importStudents(file);
      setResult(data);
      onImported?.(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleTemplate = async () => {
    try {
      await downloadStudentImportTemplate();
    } catch (e) {
      setError(e.message);
    }
  };

  const handleSaveResult = () => {
    saveImportResultFile(result);
    setResult((r) => ({ ...r, saved: true }));
  };

  const footer = result
    ? [
        <button
          key="download"
          onClick={handleSaveResult}
          className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 mr-2 cursor-pointer"
        >
          Download result file
        </button>,
        <button key="done" onClick={handleClose} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer">
          Done
        </button>,
      ]
    : [
        <button key="cancel" onClick={handleClose} className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 mr-2 cursor-pointer">
          Cancel
        </button>,
        <button
          key="import"
          onClick={handleImport}
          disabled={!file || loading}
          className={`px-4 py-2 text-white rounded-lg ${
            !file || loading ? "bg-gray-400 cursor-not-allowed" : "bg-blue-600 hover:bg-blue-700 cursor-pointer"
          }`}
        >
          {loading ? "Creating accounts..." : "Import and create accounts"}
        </button>,
      ];

  const summary = result?.summary;

  return (
    <Modal
      title="Import students from Excel"
      open={open}
      onCancel={handleClose}
      footer={footer}
      width={960}
      centered
      destroyOnHidden
      maskClosable={false}
    >
      {result ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 text-sm">
            <Tag>Rows: {summary.totalRows}</Tag>
            <Tag color="green">Created: {summary.createdCount}</Tag>
            <Tag color="orange">Skipped: {summary.skippedCount}</Tag>
            <Tag color={summary.failedCount ? "red" : "default"}>Failed: {summary.failedCount}</Tag>
          </div>
          {summary.createdCount > 0 && (
            <Alert
              type="warning"
              showIcon
              message="Temporary passwords are shown only now."
              description="Download the result file and send each student their password privately. Ask them to change it after signing in."
            />
          )}
          <Table
            size="small"
            rowKey="row"
            columns={resultColumns}
            dataSource={result.results}
            pagination={{ pageSize: 8, hideOnSinglePage: true }}
            rowClassName={(r) => (r.status === "failed" ? "bg-red-50" : r.status === "skipped" ? "bg-orange-50" : "")}
            scroll={{ x: "max-content" }}
          />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4 text-sm text-gray-600">
            <p>
              Columns: <code>{COLUMNS}</code>. Emails must end with @{SCHOOL_EMAIL_DOMAIN}. Up to 500 rows.
            </p>
            <button onClick={handleTemplate} className="flex items-center gap-1.5 text-blue-600 hover:underline whitespace-nowrap cursor-pointer">
              <Download className="w-4 h-4" /> Template
            </button>
          </div>

          <Upload.Dragger accept={ACCEPT} beforeUpload={pickFile} showUploadList={false} disabled={loading} multiple={false}>
            <div className="py-4 flex flex-col items-center gap-2">
              <FileSpreadsheet className="w-10 h-10 text-emerald-600" />
              <p className="font-medium text-gray-800">{file ? file.name : "Click or drop an .xlsx / .csv file here"}</p>
              <p className="text-xs text-gray-500">
                Max {MAX_SIZE_MB} MB. Accounts are created as soon as you click Import; rows with errors are skipped.
              </p>
            </div>
          </Upload.Dragger>

          {error && <Alert type="error" showIcon message={error} />}
        </div>
      )}
    </Modal>
  );
}

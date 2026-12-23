import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Avatar } from "@mui/material";
import { Input, Popconfirm, Select, Spin, notification } from "antd";
import { Trash2 } from "lucide-react";
import { applicationNotesApi } from "../../../../modules/services/applicationsService";

const MAX_NOTE = 2000;

const authorName = (author) => `${author?.last_name || ""} ${author?.first_name || ""}`.trim() || "—";

/**
 * Employer-only notes and tags on one application (never shown to the student).
 * Tags are saved as soon as they change; notes are added one by one.
 */
export default function NotesTagsTab({ application }) {
  const { t, i18n } = useTranslation();
  const applicationId = application?.id;

  const [tags, setTags] = useState(application?.tags || []);
  const [tagOptions, setTagOptions] = useState([]);
  const [savingTags, setSavingTags] = useState(false);

  const [notes, setNotes] = useState([]);
  const [loadingNotes, setLoadingNotes] = useState(true);
  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    setTags(application?.tags || []);
  }, [application?.tags]);

  useEffect(() => {
    if (!applicationId) return;
    let cancelled = false;
    setLoadingNotes(true);
    applicationNotesApi
      .list(applicationId)
      .then((list) => !cancelled && setNotes(list))
      .catch(() => !cancelled && notification.error({ message: t("notesTags.loadFailed"), placement: "topRight" }))
      .finally(() => !cancelled && setLoadingNotes(false));
    applicationNotesApi
      .companyTags()
      .then((list) => !cancelled && setTagOptions(list.map(({ tag }) => ({ value: tag, label: tag }))))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [applicationId, t]);

  const saveTags = async (next) => {
    const previous = tags;
    setTags(next);
    setSavingTags(true);
    try {
      setTags(await applicationNotesApi.setTags(applicationId, next));
    } catch (error) {
      setTags(previous);
      notification.error({
        message: t("notesTags.tagsFailed"),
        description: error.response?.data?.message,
        placement: "topRight",
      });
    } finally {
      setSavingTags(false);
    }
  };

  const addNote = async () => {
    const content = draft.trim();
    if (!content) return;
    setPosting(true);
    try {
      const note = await applicationNotesApi.create(applicationId, content);
      setNotes((list) => [note, ...list]);
      setDraft("");
    } catch (error) {
      notification.error({
        message: t("notesTags.addFailed"),
        description: error.response?.data?.message,
        placement: "topRight",
      });
    } finally {
      setPosting(false);
    }
  };

  const deleteNote = async (noteId) => {
    try {
      await applicationNotesApi.remove(applicationId, noteId);
      setNotes((list) => list.filter((n) => n.id !== noteId));
    } catch (error) {
      notification.error({
        message: t("notesTags.deleteFailed"),
        description: error.response?.data?.message,
        placement: "topRight",
      });
    }
  };

  return (
    <div className="space-y-8">
      <p className="text-sm text-gray-500">{t("notesTags.privateHint")}</p>

      <section>
        <h4 className="font-semibold text-gray-900 mb-2">{t("notesTags.tags")}</h4>
        <Select
          mode="tags"
          value={tags}
          onChange={saveTags}
          options={tagOptions}
          loading={savingTags}
          tokenSeparators={[","]}
          maxCount={10}
          placeholder={t("notesTags.tagsPlaceholder")}
          className="w-full"
        />
        <p className="text-xs text-gray-400 mt-1">{t("notesTags.tagsHint")}</p>
      </section>

      <section>
        <h4 className="font-semibold text-gray-900 mb-2">{t("notesTags.notes")}</h4>
        {/* Room for antd's character count, which sits absolutely below the textarea. */}
        <div className="pb-6">
          <Input.TextArea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            maxLength={MAX_NOTE}
            showCount
            placeholder={t("notesTags.notePlaceholder")}
          />
        </div>
        <div className="flex justify-end mt-2">
          <button
            onClick={addNote}
            disabled={!draft.trim() || posting}
            className={`px-4 py-1.5 rounded-lg text-sm text-white ${
              !draft.trim() || posting ? "bg-gray-400 cursor-not-allowed" : "bg-blue-600 hover:bg-blue-700 cursor-pointer"
            }`}
          >
            {t("notesTags.addNote")}
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {loadingNotes ? (
            <div className="flex justify-center py-6">
              <Spin />
            </div>
          ) : notes.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-6">{t("notesTags.noNotes")}</p>
          ) : (
            notes.map((note) => (
              <div key={note.id} className="border border-gray-200 rounded-lg p-3">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar src={note.author?.avatar} sx={{ width: 24, height: 24, fontSize: "0.7rem" }}>
                      {authorName(note.author).charAt(0)}
                    </Avatar>
                    <span className="text-sm font-medium text-gray-800 truncate">{authorName(note.author)}</span>
                    <span className="text-xs text-gray-400 whitespace-nowrap">
                      {new Date(note.created_at).toLocaleString(i18n.language)}
                    </span>
                  </div>
                  <Popconfirm
                    title={t("notesTags.deleteConfirm")}
                    okText={t("notesTags.delete")}
                    cancelText={t("invitations.cancel")}
                    okButtonProps={{ danger: true }}
                    onConfirm={() => deleteNote(note.id)}
                  >
                    <button className="text-gray-400 hover:text-red-600 cursor-pointer" aria-label={t("notesTags.delete")}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </Popconfirm>
                </div>
                <p className="text-sm text-gray-700 whitespace-pre-line">{note.content}</p>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

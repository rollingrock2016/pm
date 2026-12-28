import { useState, type FormEvent } from "react";
import { Comments } from "@/components/Comments";
import { Dialog } from "@/components/Dialog";
import type { BoardDetails, User } from "@/lib/api";
import { parseLabels, type Card, type ChecklistItem } from "@/lib/kanban";
import {
  inputClass,
  labelClass,
  primaryButtonClass,
  quietButtonClass,
  secondaryButtonClass,
} from "@/lib/styles";

type CardDialogProps = {
  card: Card;
  details: BoardDetails;
  user: User;
  // Given only the fields that the user changed.
  onSave: (fields: Partial<Card>) => void;
  onClose: () => void;
};

const fieldClass = `mt-2 w-full ${inputClass}`;

export const CardDialog = ({
  card,
  details,
  user,
  onSave,
  onClose,
}: CardDialogProps) => {
  // The card as it was when opened. Comparing with this, rather than the card as it
  // is now, means that saving does not undo what someone else changed meanwhile.
  const [original] = useState(card);
  const [draft, setDraft] = useState(card);
  const [labels, setLabels] = useState(card.labels.join(", "));
  const [newItem, setNewItem] = useState("");
  const canEdit = details.role !== "viewer";

  const update = (fields: Partial<Card>) => setDraft({ ...draft, ...fields });

  const updateItem = (index: number, fields: Partial<ChecklistItem>) =>
    update({
      checklist: draft.checklist.map((item, i) =>
        i === index ? { ...item, ...fields } : item
      ),
    });

  const withNewItem = () =>
    newItem.trim()
      ? [...draft.checklist, { text: newItem.trim(), done: false }]
      : draft.checklist;

  const addItem = () => {
    update({ checklist: withNewItem() });
    setNewItem("");
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.title.trim()) {
      return;
    }
    const edited: Card = {
      ...draft,
      title: draft.title.trim(),
      details: draft.details.trim(),
      labels: parseLabels(labels),
      // Including a step that was typed, but not added.
      checklist: withNewItem().filter((item) => item.text.trim()),
    };
    const changed = Object.fromEntries(
      Object.entries(edited).filter(
        ([field, value]) =>
          JSON.stringify(value) !== JSON.stringify(original[field as keyof Card])
      )
    );
    if (Object.keys(changed).length > 0) {
      onSave(changed);
    }
    onClose();
  };

  return (
    <Dialog title={canEdit ? "Edit card" : card.title} onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <fieldset disabled={!canEdit} className="space-y-5">
          <label className={labelClass}>
            Card title
            <input
              value={draft.title}
              onChange={(event) => update({ title: event.target.value })}
              className={fieldClass}
              autoFocus
              required
            />
          </label>
          <label className={labelClass}>
            Details
            <textarea
              value={draft.details}
              onChange={(event) => update({ details: event.target.value })}
              rows={4}
              className={`resize-y ${fieldClass}`}
            />
          </label>
          <div className="grid gap-5 sm:grid-cols-3">
            <label className={labelClass}>
              Priority
              <select
                value={draft.priority ?? ""}
                onChange={(event) =>
                  update({ priority: (event.target.value || null) as Card["priority"] })
                }
                className={fieldClass}
              >
                <option value="">None</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </label>
            <label className={labelClass}>
              Due date
              <input
                type="date"
                value={draft.dueDate ?? ""}
                onChange={(event) => update({ dueDate: event.target.value || null })}
                max="9999-12-31"
                className={fieldClass}
              />
            </label>
            <label className={labelClass}>
              Assignee
              <select
                value={draft.assignee ?? ""}
                onChange={(event) => update({ assignee: event.target.value || null })}
                className={fieldClass}
              >
                <option value="">Nobody</option>
                {details.members.map(({ username }) => (
                  <option key={username}>{username}</option>
                ))}
              </select>
            </label>
          </div>
          <label className={labelClass}>
            Labels
            <input
              value={labels}
              onChange={(event) => setLabels(event.target.value)}
              placeholder="Separate with commas"
              className={fieldClass}
            />
          </label>

          <div>
            <h3 className={labelClass}>Checklist</h3>
            <ul className="mt-2 space-y-2">
              {draft.checklist.map((item, index) => (
                <li key={index} className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={item.done}
                    onChange={(event) =>
                      updateItem(index, { done: event.target.checked })
                    }
                    aria-label={`Done: ${item.text}`}
                  />
                  <input
                    value={item.text}
                    onChange={(event) =>
                      updateItem(index, { text: event.target.value })
                    }
                    aria-label={`Step ${index + 1}`}
                    className={`min-w-0 flex-1 ${inputClass}`}
                  />
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() =>
                        update({
                          checklist: draft.checklist.filter((_, i) => i !== index),
                        })
                      }
                      aria-label={`Remove step ${index + 1}`}
                      className={quietButtonClass}
                    >
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {canEdit && (
              <div className="mt-2 flex gap-3">
                <input
                  value={newItem}
                  onChange={(event) => setNewItem(event.target.value)}
                  onKeyDown={(event) => {
                    // Adds the step, rather than saving the card.
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addItem();
                    }
                  }}
                  placeholder="Add a step"
                  aria-label="Add a step"
                  className={`min-w-0 flex-1 ${inputClass}`}
                />
                <button
                  type="button"
                  onClick={addItem}
                  className={secondaryButtonClass}
                >
                  Add
                </button>
              </div>
            )}
          </div>
        </fieldset>
        {canEdit && (
          <div className="mt-6 flex gap-3">
            <button type="submit" className={primaryButtonClass}>
              Save
            </button>
            <button type="button" onClick={onClose} className={secondaryButtonClass}>
              Cancel
            </button>
          </div>
        )}
      </form>
      <Comments details={details} cardId={card.id} user={user} />
    </Dialog>
  );
};

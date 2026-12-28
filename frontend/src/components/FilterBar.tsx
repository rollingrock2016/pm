import { NO_FILTER, type Filter } from "@/lib/kanban";
import { inputClass, quietButtonClass } from "@/lib/styles";

type FilterBarProps = {
  filter: Filter;
  assignees: string[];
  labels: string[];
  onChange: (filter: Filter) => void;
};

export const FilterBar = ({
  filter,
  assignees,
  labels,
  onChange,
}: FilterBarProps) => {
  const isActive = Object.values(filter).some(Boolean);

  const select = (
    field: "priority" | "assignee" | "label",
    name: string,
    all: string,
    options: string[]
  ) => (
    <select
      aria-label={name}
      value={filter[field]}
      onChange={(event) => onChange({ ...filter, [field]: event.target.value })}
      className={`max-w-48 ${inputClass}`}
    >
      <option value="">{all}</option>
      {options.map((option) => (
        <option key={option}>{option}</option>
      ))}
    </select>
  );

  return (
    <div role="search" className="flex flex-wrap items-center gap-3">
      <input
        type="search"
        value={filter.text}
        onChange={(event) => onChange({ ...filter, text: event.target.value })}
        placeholder="Search cards"
        aria-label="Search cards"
        className={`w-full sm:w-56 ${inputClass}`}
      />
      {select("priority", "Filter by priority", "Any priority", [
        "high",
        "medium",
        "low",
      ])}
      {select("assignee", "Filter by assignee", "Anyone", assignees)}
      {select("label", "Filter by label", "Any label", labels)}
      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          checked={filter.isOverdue}
          onChange={(event) =>
            onChange({ ...filter, isOverdue: event.target.checked })
          }
        />
        Overdue
      </label>
      {isActive && (
        <button
          type="button"
          onClick={() => onChange(NO_FILTER)}
          className={quietButtonClass}
        >
          Clear filters
        </button>
      )}
    </div>
  );
};

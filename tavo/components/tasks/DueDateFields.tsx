"use client";

/**
 * Due-date form controls shared by the add / edit task forms.
 * The date alone means "end of that day" in the user's timezone;
 * an optional time makes the deadline exact.
 *
 * Pass `date`/`time` + `onDate`/`onTime` for controlled usage, or
 * `defaultDate`/`defaultTime` for uncontrolled usage.
 */
export function DueDateFields({
  idPrefix,
  date,
  time,
  onDate,
  onTime,
  defaultDate = "",
  defaultTime = "",
}: {
  idPrefix: string;
  date?: string;
  time?: string;
  onDate?: (value: string) => void;
  onTime?: (value: string) => void;
  defaultDate?: string;
  defaultTime?: string;
}) {
  const controlled = typeof onDate === "function";

  return (
    <div className="grid grid-cols-[1fr_auto] gap-2">
      <div>
        <label className="label" htmlFor={`${idPrefix}-due`}>
          Due date <span className="font-normal text-muted">(optional)</span>
        </label>
        <input
          id={`${idPrefix}-due`}
          name="dueDate"
          type="date"
          className="input"
          {...(controlled
            ? { value: date ?? "", onChange: (e: React.ChangeEvent<HTMLInputElement>) => onDate!(e.target.value) }
            : { defaultValue: defaultDate })}
        />
      </div>
      <div className="w-28">
        <label className="label" htmlFor={`${idPrefix}-time`}>
          Time
        </label>
        <input
          id={`${idPrefix}-time`}
          name="dueTime"
          type="time"
          className="input"
          aria-describedby={`${idPrefix}-time-hint`}
          {...(controlled
            ? { value: time ?? "", onChange: (e: React.ChangeEvent<HTMLInputElement>) => onTime!(e.target.value) }
            : { defaultValue: defaultTime })}
        />
      </div>
      <span id={`${idPrefix}-time-hint`} className="sr-only">
        Optional time of day. Without a time the task is due at the end of the
        chosen day.
      </span>
    </div>
  );
}

import { inputClass, labelClass } from "@/lib/styles";

type AccountFieldsProps = {
  username: string;
  password: string;
  onUsernameChange: (username: string) => void;
  onPasswordChange: (password: string) => void;
  // Whether this is a new account, whose name and password must follow the rules.
  isNew: boolean;
};

export const AccountFields = ({
  username,
  password,
  onUsernameChange,
  onPasswordChange,
  isNew,
}: AccountFieldsProps) => (
  <>
    <label className={labelClass}>
      Username
      <input
        value={username}
        onChange={(event) => onUsernameChange(event.target.value)}
        className={`mt-2 w-full ${inputClass}`}
        autoComplete={isNew ? "off" : "username"}
        required
        {...(isNew && {
          pattern: "\\s*[A-Za-z0-9_.\\-]{3,32}\\s*",
          title: "3 to 32 letters, numbers, dots, dashes, or underscores",
        })}
      />
    </label>
    <PasswordField
      label="Password"
      value={password}
      onChange={onPasswordChange}
      isNew={isNew}
    />
  </>
);

type PasswordFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  isNew: boolean;
};

export const PasswordField = ({
  label,
  value,
  onChange,
  isNew,
}: PasswordFieldProps) => (
  <label className={labelClass}>
    {label}
    <input
      type="password"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={`mt-2 w-full ${inputClass}`}
      autoComplete={isNew ? "new-password" : "current-password"}
      placeholder={isNew ? "At least 8 characters" : undefined}
      minLength={isNew ? 8 : undefined}
      maxLength={128}
      required
    />
  </label>
);

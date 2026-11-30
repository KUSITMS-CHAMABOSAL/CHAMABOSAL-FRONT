import { NumberKeypad } from "@toss/tds-mobile";

import { toAmount } from "../lib/amount";

interface AmountKeypadProps {
  /** 쓴 금액이에요. 비어 있으면 null이에요. */
  value: number | null;
  onChange: (value: number | null) => void;
}

/** 쓴 금액을 넣는 TDS 숫자 키패드예요. [인증하기] 아래에 붙여 버튼이 키패드 위에 떠 있게 해요. */
const AmountKeypad = ({ value, onChange }: AmountKeypadProps) => {
  const digits = value === null ? "" : String(value);
  return (
    <NumberKeypad
      onKeyClick={key => onChange(toAmount(digits + key, value))}
      onBackspaceClick={() => onChange(toAmount(digits.slice(0, -1), value))}
    />
  );
};

export default AmountKeypad;

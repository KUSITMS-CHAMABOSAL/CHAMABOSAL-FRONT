import { type RefObject, useEffect, useRef } from "react";
import { TextField } from "@toss/tds-mobile";

import { toAmount } from "../lib/amount";

interface AmountFieldProps {
  /** 쓴 금액이에요. 비어 있으면 null이에요. */
  value: number | null;
  onChange: (value: number | null) => void;
  /** 키패드가 열려 있어요. 키패드는 [인증하기] 아래에 그려서 폼이 들고 있어요. */
  isKeypadOpen: boolean;
  onKeypadOpenChange: (open: boolean) => void;
  /** 키패드와 [인증하기]가 있는 하단 영역이에요. 여기를 눌러도 키패드를 닫지 않아요. */
  bottomRef: RefObject<HTMLDivElement | null>;
}

const commaize = (value: number | null) => (value === null ? "" : value.toLocaleString("ko-KR"));

/**
 * 쓴 금액 칸이에요. 시안처럼 기기 키보드 대신 TDS 숫자 키패드로 입력해요.
 * 칸을 누르면 키패드가 열리고, 칸과 하단 영역 밖을 누르면 닫히면서 스크롤을 처음으로 돌려요(시안 메모).
 * 키를 누르면 칸의 포커스가 빠져서 blur가 아니라 바깥 누르기로 닫아요.
 * [인증하기]를 누르는 순간 닫으면 버튼이 내려가 탭이 빗나갈 수 있어서, 하단 영역은 바깥으로 치지 않아요.
 */
const AmountField = ({
  value,
  onChange,
  isKeypadOpen,
  onKeypadOpenChange,
  bottomRef,
}: AmountFieldProps) => {
  const fieldRef = useRef<HTMLDivElement>(null);

  // 칸이 하단 영역에 가려지면 바로 위로 올려요(시안 메모: 텍스트필드 선택 시 스크롤 위치 이동).
  // TDS가 하단 영역만큼 아래 여백을 늘린 뒤에야 내릴 수 있어서, 문서 높이가 바뀔 때마다 다시 맞춰요.
  useEffect(() => {
    if (!isKeypadOpen) return;
    const reveal = () => {
      const field = fieldRef.current?.getBoundingClientRect();
      const bottom = bottomRef.current?.getBoundingClientRect();
      if (!field || !bottom) return;
      const hidden = field.bottom - bottom.top;
      if (hidden > 0) window.scrollBy({ top: hidden, behavior: "smooth" });
    };
    const observer = new ResizeObserver(reveal);
    observer.observe(document.body);
    return () => observer.disconnect();
  }, [isKeypadOpen, bottomRef]);

  useEffect(() => {
    if (!isKeypadOpen) return;
    const closeOnOutside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (fieldRef.current?.contains(target) || bottomRef.current?.contains(target)) return;
      onKeypadOpenChange(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    document.addEventListener("pointerdown", closeOnOutside);
    return () => document.removeEventListener("pointerdown", closeOnOutside);
  }, [isKeypadOpen, onKeypadOpenChange, bottomRef]);

  return (
    <div ref={fieldRef}>
      <TextField.Clearable
        variant="box"
        label="쓴 금액 *"
        labelOption="sustain"
        suffix="원"
        value={commaize(value)}
        // 기기 키보드를 띄우지 않아요. 브라우저에서 개발할 때는 키보드 입력도 받아요.
        inputMode="none"
        onFocus={() => onKeypadOpenChange(true)}
        onChange={event => onChange(toAmount(event.target.value.replace(/\D/g, ""), value))}
        onClear={() => onChange(null)}
      />
    </div>
  );
};

export default AmountField;

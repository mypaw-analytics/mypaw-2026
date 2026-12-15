/**
 * 실제 사용자가 아닌 예시(샘플) 데이터임을 표시하는 작은 배지.
 * 실제 이웃 데이터가 연결되면 해당 항목에서는 isSample을 false로 두면 됩니다.
 */
export default function SampleBadge() {
  return (
    <span
      className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-[#EFE9E3] text-[#7A6F67] text-[10px] font-bold whitespace-nowrap"
      title="실제 사용자가 아닌 예시예요"
    >
      예시
    </span>
  );
}

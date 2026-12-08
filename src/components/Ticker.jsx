const TEXT =
  "ASK A QUESTION ✦ CONFESS SOMETHING ✦ FALL DOWN A RABBIT HOLE ✦ NEW ISSUE EVERY MONTH ✦ ";

export default function Ticker() {
  return (
    <div className="hx-ticker" aria-hidden="true">
      <span className="hx-ticker-track">{TEXT.repeat(10)}</span>
    </div>
  );
}

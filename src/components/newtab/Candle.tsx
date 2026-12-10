/**
 * The animated candle above the tabs: Karl's candle pen with white wax and
 * a blue flame. All styling lives in index.css under the .vigil-candle
 * prefix; the piece keeps its original proportions and is scaled into an
 * 80px-tall slot by a bottom-anchored transform.
 */
export default function Candle() {
  return (
    <div aria-hidden="true" className="vigil-candle">
      <div className="vc-holder">
        <div className="vc-candle">
          <div className="vc-blinking-glow" />
          <div className="vc-thread" />
          <div className="vc-glow" />
          <div className="vc-flame" />
        </div>
      </div>
    </div>
  );
}

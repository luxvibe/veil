export function CoinToken({ count }: { count: number }) {
 return <span className="coins"><span className="coin-token" aria-hidden="true"><span>V</span></span><span>{count}</span></span>;
}

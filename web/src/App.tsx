// The root React component: everything React shows on the page starts here.
// Add your own components next to <Guestbook />.

import { Guestbook } from "./Guestbook.tsx";

export function App({ maxName, maxMessage }: { maxName: number; maxMessage: number }) {
  return <Guestbook maxName={maxName} maxMessage={maxMessage} />;
}

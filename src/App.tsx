import { APP } from "./app";
import { Frame } from "./frame/Frame";
import { TicTacToe } from "./TicTacToe";

export function App() {
  return (
    <Frame app={APP}>
      <TicTacToe />
    </Frame>
  );
}

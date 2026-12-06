import { fireEvent, render, screen } from "@testing-library/react-native";
import Markdown from "@/components/Markdown";

const GROCERIES = `# Groceries

- [x] Oat milk
- [ ] Lemons (3)
- [ ] Eggs

Ask about **fresh** bread at [the bakery](https://example.com).

#shopping #home`;

describe("Markdown", () => {
  it("renders headings, bold text and links", async () => {
    await render(<Markdown content={GROCERIES} />);
    expect(screen.getByRole("header", { name: "Groceries" })).toBeOnTheScreen();
    expect(screen.getByText("fresh")).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "the bakery" })).toBeOnTheScreen();
  });

  it("renders tasks as checkboxes with their checked state", async () => {
    await render(<Markdown content={GROCERIES} onToggleTask={() => {}} />);
    expect(screen.getByRole("checkbox", { name: "Oat milk" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Lemons (3)" })).not.toBeChecked();
    expect(screen.getAllByRole("checkbox")).toHaveLength(3);
  });

  it("reports which task was tapped, in document order", async () => {
    const onToggleTask = jest.fn();
    await render(<Markdown content={GROCERIES} onToggleTask={onToggleTask} />);
    await fireEvent.press(screen.getByRole("checkbox", { name: "Eggs" }));
    expect(onToggleTask).toHaveBeenCalledWith(2);
  });

  it("makes checkboxes read-only when there is no toggle handler", async () => {
    await render(<Markdown content={GROCERIES} />);
    expect(screen.getByRole("checkbox", { name: "Lemons (3)" })).toBeDisabled();
  });

  it("does not count task-like lines in code blocks", async () => {
    const onToggleTask = jest.fn();
    await render(<Markdown content={"```\n- [ ] in code\n```\n\n- [ ] Real"} onToggleTask={onToggleTask} />);
    await fireEvent.press(screen.getByRole("checkbox", { name: "Real" }));
    expect(onToggleTask).toHaveBeenCalledWith(0);
  });

  it("renders tags as tappable links that report the tag", async () => {
    const onTagPress = jest.fn();
    await render(<Markdown content={GROCERIES} onTagPress={onTagPress} />);
    await fireEvent.press(screen.getByLabelText("Tag home"));
    expect(onTagPress).toHaveBeenCalledWith("home");
  });

  it("does not turn headings or mid-word hashes into tags", async () => {
    await render(<Markdown content={"# Title\n\nissue#12"} />);
    expect(screen.queryByLabelText(/^Tag /)).toBeNull();
  });

  it("shows code blocks with their language", async () => {
    await render(<Markdown content={"```ts\nconst a = 1;\n```"} />);
    expect(screen.getByLabelText("Code in ts")).toBeOnTheScreen();
    expect(screen.getByText("const a = 1;")).toBeOnTheScreen();
  });
});

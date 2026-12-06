import { fireEvent, render, screen } from "@testing-library/react-native";
import { Pencil } from "lucide-react-native";
import { Sheet, SheetItem } from "@/components/ui";

const renderSheet = (visible: boolean, onClose = jest.fn(), onEdit = jest.fn()) =>
  render(
    <Sheet visible={visible} onClose={onClose} title="Memo">
      <SheetItem icon={Pencil} label="Edit" onPress={onEdit} />
    </Sheet>,
  );

describe("Sheet", () => {
  it("renders nothing while closed", async () => {
    await renderSheet(false);
    expect(screen.queryByText("Edit")).toBeNull();
  });

  it("shows its title and items when open", async () => {
    await renderSheet(true);
    expect(screen.getByRole("header", { name: "Memo" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Edit" })).toBeOnTheScreen();
  });

  it("runs an item's action", async () => {
    const onEdit = jest.fn();
    await renderSheet(true, jest.fn(), onEdit);
    await fireEvent.press(screen.getByRole("button", { name: "Edit" }));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it("closes when the dimmed backdrop is tapped", async () => {
    const onClose = jest.fn();
    await renderSheet(true, onClose);
    // The backdrop fades in on the native animation driver, which Jest only mocks, so it stays
    // at opacity 0 here and counts as hidden. Query it anyway; the fade is checked on device.
    await fireEvent.press(screen.getByRole("button", { name: "Close", includeHiddenElements: true }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

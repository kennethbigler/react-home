import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import CategoriesDialog from "./CategoriesDialog";
import { CategoryColorSaveError } from "./useNetWorthEntries";
import { resolveCategoryMerges } from "./resolveCategoryMerges";

describe("resume | finances | net-worth | CategoriesDialog", () => {
  describe("resolveCategoryMerges", () => {
    it("maps merges onto destination names and skips missing rows", () => {
      expect(
        resolveCategoryMerges(
          [
            { from: "Cash", intoRowId: "keep" },
            { from: "Old", intoRowId: "gone" },
          ],
          [
            { id: "keep", name: "Investments", previousName: "Investments" },
            { id: "new", name: "Home" },
          ],
        ),
      ).toEqual([{ from: "Cash", into: "Investments" }]);
    });

    it("uses the current name when previousName is absent", () => {
      expect(
        resolveCategoryMerges(
          [{ from: "Cash", intoRowId: "dest" }],
          [{ id: "dest", name: "Home" }],
        ),
      ).toEqual([{ from: "Cash", into: "Home" }]);
    });
  });
  it("saves trimmed unique category names with previous-name mappings", () => {
    const onSave = vi.fn();
    const onClose = vi.fn();

    render(
      <CategoriesDialog
        open
        categories={["Cash", "Investments"]}
        onClose={onClose}
        onSave={onSave}
      />,
    );

    fireEvent.change(screen.getByLabelText("Category 1"), {
      target: { value: "Liquid" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add Category" }));
    fireEvent.change(screen.getByLabelText("Category 3"), {
      target: { value: "Home" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onSave).toHaveBeenCalledWith(
      ["Liquid", "Investments", "Home"],
      [
        { name: "Liquid", previousName: "Cash" },
        { name: "Investments", previousName: "Investments" },
        { name: "Home", previousName: undefined },
      ],
      [],
      {},
    );
  });

  it("removes a category without merging when No is chosen", async () => {
    const onSave = vi.fn();

    render(
      <CategoriesDialog
        open
        categories={["Cash", "Investments"]}
        onClose={vi.fn()}
        onSave={onSave}
      />,
    );

    fireEvent.click(
      screen.getAllByRole("button", { name: "remove category" })[0],
    );
    expect(
      screen.getByRole("dialog", { name: "Apply removed category values?" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "No" }));

    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", {
          name: "Apply removed category values?",
        }),
      ).not.toBeInTheDocument(),
    );

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onSave).toHaveBeenCalledWith(
      ["Investments"],
      [{ name: "Investments", previousName: "Investments" }],
      [],
      {},
    );
  });

  it("merges removed category values into the selected category when Yes is chosen", async () => {
    const onSave = vi.fn();

    render(
      <CategoriesDialog
        open
        categories={["Cash", "Investments", "Home"]}
        onClose={vi.fn()}
        onSave={onSave}
      />,
    );

    fireEvent.click(
      screen.getAllByRole("button", { name: "remove category" })[2],
    );
    expect(
      screen.getByText(
        /Would you like to apply Home's values to another category/,
      ),
    ).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Category" }));
    fireEvent.click(screen.getByRole("option", { name: "Investments" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes" }));

    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", {
          name: "Apply removed category values?",
        }),
      ).not.toBeInTheDocument(),
    );

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onSave).toHaveBeenCalledWith(
      ["Cash", "Investments"],
      [
        { name: "Cash", previousName: "Cash" },
        { name: "Investments", previousName: "Investments" },
      ],
      [{ from: "Home", into: "Investments" }],
      {},
    );
  });

  it("shows validation errors for empty and duplicate names", () => {
    const onSave = vi.fn();

    render(
      <CategoriesDialog
        open
        categories={["Cash"]}
        onClose={vi.fn()}
        onSave={onSave}
      />,
    );

    fireEvent.change(screen.getByLabelText("Category 1"), {
      target: { value: "   " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Category names cannot be empty.",
    );
    expect(onSave).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Category 1"), {
      target: { value: "Cash" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add Category" }));
    fireEvent.change(screen.getByLabelText("Category 2"), {
      target: { value: "Cash" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Category names must be unique.",
    );
    expect(onSave).not.toHaveBeenCalled();
  });

  it("calls onClose when Cancel is clicked", () => {
    const onClose = vi.fn();

    render(
      <CategoriesDialog
        open
        categories={[]}
        onClose={onClose}
        onSave={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("saves an empty category list after removing the last row", () => {
    const onSave = vi.fn();

    render(
      <CategoriesDialog
        open
        categories={["Cash"]}
        onClose={vi.fn()}
        onSave={onSave}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "remove category" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onSave).toHaveBeenCalledWith([], [], [], {});
  });

  it("prevents removing every category while entries contain data", () => {
    const onSave = vi.fn();

    render(
      <CategoriesDialog
        open
        categories={["Cash"]}
        hasEntries
        onClose={vi.fn()}
        onSave={onSave}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "remove category" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Keep at least one category while net worth entries contain data.",
    );
    expect(onSave).not.toHaveBeenCalled();
  });

  it("removes a newly added category without a merge prompt", () => {
    const onSave = vi.fn();

    render(
      <CategoriesDialog
        open
        categories={["Cash"]}
        onClose={vi.fn()}
        onSave={onSave}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Add Category" }));
    fireEvent.change(screen.getByLabelText("Category 2"), {
      target: { value: "Home" },
    });
    fireEvent.click(
      screen.getAllByRole("button", { name: "remove category" })[1],
    );

    expect(
      screen.queryByRole("dialog", {
        name: "Apply removed category values?",
      }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith(
      ["Cash"],
      [{ name: "Cash", previousName: "Cash" }],
      [],
      {},
    );
  });

  it("closes the merge prompt without removing when dismissed", async () => {
    render(
      <CategoriesDialog
        open
        categories={["Cash", "Investments"]}
        onClose={vi.fn()}
        onSave={vi.fn()}
      />,
    );

    fireEvent.click(
      screen.getAllByRole("button", { name: "remove category" })[0],
    );
    expect(
      screen.getByRole("dialog", { name: "Apply removed category values?" }),
    ).toBeInTheDocument();

    fireEvent.keyDown(
      screen.getByRole("dialog", { name: "Apply removed category values?" }),
      { key: "Escape", code: "Escape" },
    );

    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", {
          name: "Apply removed category values?",
        }),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByLabelText("Category 1")).toHaveValue("Cash");
    expect(screen.getByLabelText("Category 2")).toHaveValue("Investments");
  });

  it("updates the merge target and labels blank destination rows", async () => {
    const onSave = vi.fn();

    render(
      <CategoriesDialog
        open
        categories={["Cash", "Investments"]}
        onClose={vi.fn()}
        onSave={onSave}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Add Category" }));
    fireEvent.click(
      screen.getAllByRole("button", { name: "remove category" })[0],
    );

    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Category" }));
    // Blank destination row is labeled by its position among remaining options.
    fireEvent.click(screen.getByRole("option", { name: "Category 2" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes" }));

    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", {
          name: "Apply removed category values?",
        }),
      ).not.toBeInTheDocument(),
    );

    fireEvent.change(screen.getByLabelText("Category 2"), {
      target: { value: "Home" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onSave).toHaveBeenCalledWith(
      ["Investments", "Home"],
      [
        { name: "Investments", previousName: "Investments" },
        { name: "Home", previousName: undefined },
      ],
      [{ from: "Cash", into: "Home" }],
      {},
    );
  });

  it("drops orphaned merges when the destination row is later removed", async () => {
    const onSave = vi.fn();

    render(
      <CategoriesDialog
        open
        categories={["Cash", "Investments", "Home"]}
        onClose={vi.fn()}
        onSave={onSave}
      />,
    );

    fireEvent.click(
      screen.getAllByRole("button", { name: "remove category" })[0],
    );
    fireEvent.click(screen.getByRole("button", { name: "Yes" }));

    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", {
          name: "Apply removed category values?",
        }),
      ).not.toBeInTheDocument(),
    );

    // Remove the default merge target (Investments) without merging again.
    fireEvent.click(
      screen.getAllByRole("button", { name: "remove category" })[0],
    );
    fireEvent.click(screen.getByRole("button", { name: "No" }));

    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", {
          name: "Apply removed category values?",
        }),
      ).not.toBeInTheDocument(),
    );

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onSave).toHaveBeenCalledWith(
      ["Home"],
      [{ name: "Home", previousName: "Home" }],
      [],
      {},
    );
  });

  it("saves selected colors keyed by category name", () => {
    const onSave = vi.fn();

    render(
      <CategoriesDialog
        open
        categories={["Cash"]}
        categoryColors={{ Cash: "success" }}
        onClose={vi.fn()}
        onSave={onSave}
      />,
    );

    fireEvent.mouseDown(screen.getByLabelText("Color (C1)"));
    fireEvent.click(screen.getByRole("option", { name: "Info" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Category" }));
    fireEvent.change(screen.getByLabelText("Category 2"), {
      target: { value: "Stock" },
    });
    fireEvent.mouseDown(screen.getByLabelText("Color (C2)"));
    fireEvent.click(screen.getByRole("option", { name: "Warning" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onSave).toHaveBeenCalledWith(
      ["Cash", "Stock"],
      [
        { name: "Cash", previousName: "Cash" },
        { name: "Stock", previousName: undefined },
      ],
      [],
      { Cash: "info", Stock: "warning" },
    );
  });

  it("retries only the colors after a color-only save failure", () => {
    const onSave = vi.fn(() => {
      throw new CategoryColorSaveError();
    });
    const onSaveColors = vi.fn();

    render(
      <CategoriesDialog
        open
        categories={["Cash"]}
        onSave={onSave}
        onSaveColors={onSaveColors}
        onClose={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByLabelText("Category 1"), {
      target: { value: "Savings" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "colors could not be saved",
    );
    expect(screen.getByLabelText("Category 1")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Add Category" })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "remove category" }),
    ).toBeDisabled();

    fireEvent.mouseDown(screen.getByLabelText("Color (C1)"));
    fireEvent.click(screen.getByRole("option", { name: "Info" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSaveColors).toHaveBeenCalledWith({ Savings: "info" });
  });

  it("shows the partial-save alert when emptying categories fails on colors", () => {
    const onSave = vi.fn(() => {
      throw new CategoryColorSaveError();
    });
    render(
      <CategoriesDialog
        open
        categories={[]}
        onSave={onSave}
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "remove category" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "colors could not be saved",
    );
  });

  it("keeps a __proto__ category color as an own entry", () => {
    const onSave = vi.fn();
    render(
      <CategoriesDialog
        open
        categories={["__proto__"]}
        onSave={onSave}
        onClose={vi.fn()}
      />,
    );
    fireEvent.mouseDown(screen.getByRole("combobox", { name: /Color/ }));
    fireEvent.click(screen.getByRole("option", { name: "Info" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    const colors = onSave.mock.calls[0][3] as Record<string, string>;
    expect(Object.hasOwn(colors, "__proto__")).toBe(true);
  });
});

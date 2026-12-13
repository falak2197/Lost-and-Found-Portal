import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ReportItemForm from "../src/components/ReportItemForm";
import { processImageFile } from "../src/utils/imageUtils";
import { identifyItemFromImageData } from "../src/utils/aiObjectRecognition";

test("real AI label mapping recognizes electronics and handles unknown predictions", () => {
  const { mapLabelToCategory } = jest.requireActual("../src/utils/aiObjectRecognition");
  expect(mapLabelToCategory("laptop computer")).toBe("electronics");
  expect(mapLabelToCategory("unrecognized")).toBe("other");
});

jest.mock("../src/utils/imageUtils");
jest.mock("../src/utils/aiObjectRecognition", () => ({ identifyItemFromImageData: jest.fn() }));
jest.mock("../src/context/AuthContext", () => ({
  useAuth: () => ({ user: mockUser, isVerifiedStudent: true }),
}));
const mockUser = { uid: "user", name: "A", email: "a@chitkara.edu.in" };
const mockSubmit = jest.fn();
jest.mock("../src/context/ItemContext", () => ({ useItems: () => ({ addItemReport: mockSubmit }) }));

function setup() {
  const { container } = render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ReportItemForm />
    </MemoryRouter>
  );
  return {
    submit: container.querySelector('button[type="submit"]'),
    select: name => fireEvent.change(container.querySelector('input[type="file"]'), {
      target: { files: [new File(["image"], name, { type: "image/jpeg" })] },
    }),
  };
}

function delayed(fn) {
  let finish;
  fn.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  return value => act(async () => { finish(value); });
}

test("latest upload wins and submit is blocked until it finishes", async () => {
  const { select, submit } = setup();
  const first = delayed(processImageFile);
  const second = delayed(processImageFile);
  select("first.jpg");
  select("second.jpg");
  expect(submit).toBeDisabled();
  fireEvent.submit(submit.form);
  expect(mockSubmit).not.toHaveBeenCalled();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  await second("second");
  expect(submit).toBeEnabled();
  await first("first");
  expect(screen.getByAltText(/verification preview/)).toHaveAttribute("src", "second");
});

test("removing a pending photo invalidates its result", async () => {
  const { select, submit } = setup();
  const finish = delayed(processImageFile);
  select("first.jpg");
  fireEvent.click(screen.getByText("Remove Photo"));
  await finish("removed");
  expect(screen.queryByAltText(/verification preview/)).not.toBeInTheDocument();
  expect(submit).toBeEnabled();
});

test("a replacement invalidates the old AI suggestion and clears the preview", async () => {
  const { select } = setup();
  const finish = delayed(processImageFile);
  select("first.jpg");
  await finish("first");
  const identify = delayed(identifyItemFromImageData);
  fireEvent.click(screen.getByRole("button", { name: "Identify Item with AI" }));
  expect(identifyItemFromImageData).toHaveBeenCalled();
  const next = delayed(processImageFile);
  select("second.jpg");
  expect(screen.queryByAltText(/verification preview/)).not.toBeInTheDocument();
  await identify({ recognized: true, predictedName: "Old watch", confidence: 95 });
  await next("second");
  expect(screen.queryByText(/Old watch/)).not.toBeInTheDocument();
  expect(screen.getByAltText(/verification preview/)).toHaveAttribute("src", "second");
});

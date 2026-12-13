import { mockSession } from "./mockSession";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Contact from "../src/pages/Contact";
import { AuthProvider } from "../src/context/AuthContext";
import { ItemProvider } from "../src/context/ItemContext";
import { sendMessage } from "../src/services/moderation";

jest.mock("../src/services/moderation");
jest.mock("../src/services/items", () => ({ listItems: async () => [] }));

test("signed-in student can submit a message to the admin inbox", async () => {
  mockSession("student");
  sendMessage.mockResolvedValue({ name: "Demo" });
  render(
    <AuthProvider>
      <ItemProvider>
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Contact />
        </MemoryRouter>
      </ItemProvider>
    </AuthProvider>
  );
  await screen.findByRole("button", { name: "Send Message" });
  const fields = { Name: "Demo", "Email Address": "a@example.org", Subject: "Item", Message: "Please help me." };
  for (const [label, value] of Object.entries(fields)) {
    fireEvent.change(screen.getByLabelText(new RegExp("^" + label)), { target: { value } });
  }
  fireEvent.click(screen.getByRole("button", { name: "Send Message" }));
  expect(await screen.findByRole("status")).toHaveTextContent(/saved in the campus admin inbox/i);
  expect(sendMessage).toHaveBeenCalledWith(expect.objectContaining({ message: fields.Message }));
});

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Dashboard } from "../features/family/dashboard";
import { demo } from "../features/family/model";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, ...rest }: { children: React.ReactNode; [key: string]: unknown }) => (
    <a {...rest}>{children}</a>
  ),
  useNavigate: () => vi.fn(),
}));

function renderDashboard(props: Partial<React.ComponentProps<typeof Dashboard>> = {}) {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <Dashboard family={demo} {...props} />
    </QueryClientProvider>,
  );
}

describe("ChorePot Buddy & 50-Avatar UI", () => {
  it("renders the live Buddy Hero Card in Child Kid Mode Overview and navigates to My Buddy Den", () => {
    renderDashboard({ initialKidMode: "amelia" });

    // Buddy Hero Card visible right at top of Overview
    expect(screen.getByLabelText("Your ChorePot Buddy")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Pet Drusilla Dragon/i })).toBeInTheDocument();

    // Tap Say Hi daily check-in
    const sayHiBtn = screen.getByRole("button", { name: /Say Hi/i });
    fireEvent.click(sayHiBtn);

    // Jump into My Buddy Den
    const denBtn = screen.getByRole("button", { name: /My Buddy Den/i });
    fireEvent.click(denBtn);

    expect(screen.getByText(/DAILY CHORE CHEST/i)).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Den & Star Shop/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /All 50 Buddies & Playdates/i })).toBeInTheDocument();

    // Open Star Shop and verify illustrated habitats render
    fireEvent.click(screen.getByRole("tab", { name: /Den & Star Shop/i }));
    expect(screen.getByText(/Den Customiser & Star Shop/i)).toBeInTheDocument();
    expect(screen.getByText(/Magical Treehouse/i)).toBeInTheDocument();

    // Open All 50 Buddies tab and verify search + switching keeps the chosen avatar
    fireEvent.click(screen.getByRole("tab", { name: /All 50 Buddies & Playdates/i }));
    expect(screen.getByText(/All \(50\)/i)).toBeInTheDocument();
    const search = screen.getByLabelText(/Search child buddies/i);
    fireEvent.change(search, { target: { value: "Capybara" } });
    const capyTile = screen.getByRole("option", { name: /Caleb Capybara/i });
    fireEvent.click(capyTile);
    expect(screen.getByRole("button", { name: /Pet Caleb Capybara/i })).toBeInTheDocument();
  });

  it("shows illustrated child avatar portraits and Bonus Treat approval option in Parent View", () => {
    renderDashboard();

    // Parent view sees Oliver & Amelia's illustrated portraits + Buddy status pills
    expect(screen.getAllByAltText(/Oliver \(Barry Blue Shark\)/i).length).toBeGreaterThan(0);
    expect(screen.getAllByAltText(/Amelia \(Drusilla Dragon\)/i).length).toBeGreaterThan(0);

    // Open Review modal on a pending chore to verify Approve + Bonus Treat button
    const reviewButtons = screen.getAllByRole("button", { name: /Review chore|View photo proof/i });
    fireEvent.click(reviewButtons[0]!);
    expect(screen.getByRole("button", { name: /Approve \+ Bonus Treat/i })).toBeInTheDocument();
  });
});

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

describe("ChorePot Buddy Studio, Wearables & 50-Avatar UI", () => {
  it("renders the Buddy Hero Card, opens zero-scroll 100%-viewport Buddy Studio, tries on wearables, and switches buddies", () => {
    const { container } = renderDashboard({ initialKidMode: "amelia" });

    // Buddy Hero Card visible right at top of Overview
    expect(screen.getByLabelText("Your ChorePot Buddy")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Pet Drusilla Dragon/i })).toBeInTheDocument();

    // Tap Say Hi daily check-in
    fireEvent.click(screen.getByRole("button", { name: /Say Hi/i }));

    // Open full-viewport Buddy Studio
    fireEvent.click(screen.getByRole("button", { name: /Open Buddy Studio/i }));

    expect(container.querySelector(".app-shell.is-buddy-studio")).not.toBeNull();
    expect(screen.getByLabelText("ChorePot Buddy Studio")).toBeInTheDocument();
    expect(screen.getByText(/DAILY CHORE CHEST/i)).toBeInTheDocument();

    // Open Wear tab, try on a locked wearable live on the Buddy Stage, and verify preview banner
    fireEvent.click(screen.getByRole("tab", { name: /Wear/i }));
    expect(screen.getByText(/Dress Up Drusilla Dragon/i)).toBeInTheDocument();
    const tryButtons = screen.getAllByRole("button", { name: /Try/i });
    fireEvent.click(tryButtons[0]!);
    expect(screen.getByText(/Trying on:/i)).toBeInTheDocument();

    // Open Den tab and verify habitats render
    fireEvent.click(screen.getByRole("tab", { name: /^Den$/i }));
    expect(screen.getByText(/Magical Treehouse/i)).toBeInTheDocument();

    // Open 50 Buddies tab and verify search + switching keeps the chosen avatar
    fireEvent.click(screen.getByRole("tab", { name: /50 Buddies/i }));
    expect(screen.getByText(/All \(50\)/i)).toBeInTheDocument();
    const search = screen.getByLabelText(/Search child buddies/i);
    fireEvent.change(search, { target: { value: "Capybara" } });
    fireEvent.click(screen.getByRole("option", { name: /Caleb Capybara/i }));
    expect(screen.getByRole("button", { name: /Pet Caleb Capybara/i })).toBeInTheDocument();
  });

  it("shows dressed-up child avatar portraits (with wearables) and Bonus Treat approval in Parent View", () => {
    const { container } = renderDashboard();

    // Parent view sees Oliver & Amelia's illustrated portraits
    expect(screen.getAllByAltText(/Oliver \(Barry Blue Shark\)/i).length).toBeGreaterThan(0);
    expect(screen.getAllByAltText(/Amelia \(Drusilla Dragon\)/i).length).toBeGreaterThan(0);

    // Equipped wearables render everywhere the child's avatar appears (including Parent View portraits!)
    const wearableOverlays = container.querySelectorAll(".cp-avatar-badge .cp-wear-layer");
    expect(wearableOverlays.length).toBeGreaterThan(0);

    // Open Review modal on a pending chore to verify Approve + Bonus Treat button
    const reviewButtons = screen.getAllByRole("button", { name: /Review chore|View photo proof/i });
    fireEvent.click(reviewButtons[0]!);
    expect(screen.getByRole("button", { name: /Approve \+ Bonus Treat/i })).toBeInTheDocument();
  });
});

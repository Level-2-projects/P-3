import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AuthContext } from "../src/features/auth";
import { ProtectedRoute } from "../src/general/routes/ProtectedRoute";
import { useRole } from "../src/general/hooks/useRole";
import { renderHook } from "@testing-library/react";
import type { SessionUser, UserRole } from "../src/lib/api";
import type { ReactNode } from "react";

function userWithRole(role: UserRole): SessionUser {
  return { id: "u1", email: `${role}@example.test`, role } as SessionUser;
}

function renderProtected({
  user,
  isLoading = false,
  allowedRoles = ["lab_tech"] as UserRole[],
}: {
  user: SessionUser | null;
  isLoading?: boolean;
  allowedRoles?: UserRole[];
}) {
  const value = {
    user,
    isAuthenticated: !!user,
    isLoading,
    login: async () => user as SessionUser,
    logout: async () => {},
    refreshUser: async () => user,
  };
  return render(
    <AuthContext.Provider value={value}>
      <MemoryRouter initialEntries={["/lab/queue"]}>
        <Routes>
          <Route element={<ProtectedRoute allowedRoles={allowedRoles} />}>
            <Route path="/lab/queue" element={<p>Lab queue</p>} />
          </Route>
          <Route path="/login" element={<p>Login page</p>} />
          <Route path="/doctor/home" element={<p>Doctor home</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe("ProtectedRoute", () => {
  it("shows a loading state while the session is being checked", () => {
    renderProtected({ user: null, isLoading: true });
    expect(screen.getByText(/Loading/)).toBeInTheDocument();
    expect(screen.queryByText("Lab queue")).not.toBeInTheDocument();
  });

  it("redirects anonymous users to /login", () => {
    renderProtected({ user: null });
    expect(screen.getByText("Login page")).toBeInTheDocument();
  });

  it("redirects a wrong role to its own home, never showing the page", () => {
    renderProtected({ user: userWithRole("treating_doctor") });
    expect(screen.getByText("Doctor home")).toBeInTheDocument();
    expect(screen.queryByText("Lab queue")).not.toBeInTheDocument();
  });

  it("renders the page for an allowed role", () => {
    renderProtected({ user: userWithRole("lab_tech") });
    expect(screen.getByText("Lab queue")).toBeInTheDocument();
  });
});

describe("useRole", () => {
  function wrapper(user: SessionUser | null) {
    return ({ children }: { children: ReactNode }) => (
      <AuthContext.Provider
        value={{
          user,
          isAuthenticated: !!user,
          isLoading: false,
          login: async () => user as SessionUser,
          logout: async () => {},
          refreshUser: async () => user,
        }}
      >
        {children}
      </AuthContext.Provider>
    );
  }

  it("reports role, hasRole and the role home path", () => {
    const { result } = renderHook(() => useRole(), {
      wrapper: wrapper(userWithRole("blood_bank_manager")),
    });
    expect(result.current.role).toBe("blood_bank_manager");
    expect(result.current.hasRole("blood_bank_manager")).toBe(true);
    expect(result.current.hasRole(["lab_tech", "blood_bank_manager"])).toBe(true);
    expect(result.current.hasRole("lab_tech")).toBe(false);
    expect(result.current.defaultPath).toBe("/blood-bank/inbox");
  });

  it("anonymous users have no role and land on /", () => {
    const { result } = renderHook(() => useRole(), { wrapper: wrapper(null) });
    expect(result.current.role).toBeNull();
    expect(result.current.hasRole("lab_tech")).toBe(false);
    expect(result.current.defaultPath).toBe("/");
  });
});

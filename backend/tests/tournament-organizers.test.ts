import { describe, expect, it } from "vitest";
import { superAdminConfig } from "@/lib/auth/super-admin";
import {
  canManageTournament,
  canRegisterTournament,
  canWithdrawTournament,
  requestStatusOf,
  type TournamentLike,
} from "@/lib/tournaments/rules";

const now = new Date("2026-11-27T12:00:00.000Z");
const future = new Date("2026-11-28T12:00:00.000Z");

function tournament(overrides: Partial<TournamentLike> = {}): TournamentLike {
  return {
    status: "open",
    maxPlayers: 4,
    players: ["p1"],
    startsAt: future,
    matches: [],
    ...overrides,
  };
}

describe("join requests", () => {
  it("reports the state of a player's request", () => {
    const t = tournament({
      requests: [
        { user: "p2", status: "pending" },
        { user: "p3", status: "declined" },
      ],
    });
    expect(requestStatusOf(t, "p1")).toBe("accepted");
    expect(requestStatusOf(t, "p2")).toBe("pending");
    expect(requestStatusOf(t, "p3")).toBe("declined");
    expect(requestStatusOf(t, "p4")).toBe("none");
    expect(requestStatusOf(t, null)).toBe("none");
  });

  it("blocks a second request and a request after a decline", () => {
    const t = tournament({
      requests: [
        { user: "p2", status: "pending" },
        { user: "p3", status: "declined" },
      ],
    });
    expect(canRegisterTournament(t, { _id: "p2" }, now)).toEqual({
      ok: false,
      reason: "ALREADY_REQUESTED",
    });
    expect(canRegisterTournament(t, { _id: "p3" }, now)).toEqual({ ok: false, reason: "DECLINED" });
    expect(canRegisterTournament(t, { _id: "p4" }, now)).toEqual({ ok: true });
  });

  it("lets a player take back a pending request but not a declined one", () => {
    const t = tournament({
      requests: [
        { user: "p2", status: "pending" },
        { user: "p3", status: "declined" },
      ],
    });
    expect(canWithdrawTournament(t, { _id: "p2" }, now)).toEqual({ ok: true });
    expect(canWithdrawTournament(t, { _id: "p3" }, now)).toEqual({
      ok: false,
      reason: "NOT_REGISTERED",
    });
  });
});

describe("who can manage a tournament", () => {
  const t = { createdBy: "org1" };
  it("allows the organizer who created it and the super admin", () => {
    expect(canManageTournament(t, { _id: "org1", role: "organizer" })).toBe(true);
    expect(canManageTournament(t, { _id: "anyone", role: "admin" })).toBe(true);
  });
  it("refuses other organizers and players, even the creator after losing the role", () => {
    expect(canManageTournament(t, { _id: "org2", role: "organizer" })).toBe(false);
    expect(canManageTournament(t, { _id: "org1", role: "player" })).toBe(false);
    expect(canManageTournament(t, { _id: "p1", role: "player" })).toBe(false);
  });
});

describe("super admin configuration", () => {
  it("uses admin@gmail.com / admin by default outside production", () => {
    expect(superAdminConfig({}, "development")).toEqual({
      email: "admin@gmail.com",
      password: "admin",
    });
    expect(superAdminConfig({}, "staging")?.password).toBe("admin");
  });
  it("has no default password in production", () => {
    expect(superAdminConfig({}, "production")).toBeNull();
    expect(
      superAdminConfig(
        { SUPER_ADMIN_EMAIL: "Boss@Uni.edu", SUPER_ADMIN_PASSWORD: "s3cret!" },
        "production",
      ),
    ).toEqual({ email: "boss@uni.edu", password: "s3cret!" });
  });
});

describe("only the configured super admin keeps the admin role", () => {
  it("demotes other admin accounts but keeps admin@gmail.com", async () => {
    const { shouldDemoteAdmin } = await import("@/lib/auth/super-admin");
    expect(shouldDemoteAdmin({ role: "admin", email: "admin@gmail.com" })).toBe(false);
    expect(shouldDemoteAdmin({ role: "admin", email: "ADMIN@gmail.com" })).toBe(false);
    expect(shouldDemoteAdmin({ role: "admin", email: "sharifannas92@gmail.com" })).toBe(true);
    expect(shouldDemoteAdmin({ role: "admin", email: null })).toBe(true);
    expect(shouldDemoteAdmin({ role: "organizer", email: "x@uni.edu" })).toBe(false);
    expect(shouldDemoteAdmin({ role: "player", email: "x@uni.edu" })).toBe(false);
  });
});

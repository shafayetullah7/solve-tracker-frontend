import { cleanup, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, test } from "vitest";
import { PeopleUnavailable } from "./PeopleUnavailable";

afterEach(cleanup);

describe("PeopleUnavailable", () => {
  test("uses shared unavailable copy", () => {
    render(() => <PeopleUnavailable where="public" />);
    expect(
      screen.getByText("This practice profile isn’t available"),
    ).toBeInTheDocument();
  });

  test("offers public places to go to guests", () => {
    render(() => <PeopleUnavailable where="public" />);
    expect(screen.getByRole("link", { name: "Browse study guides" })).toHaveAttribute("href", "/learning");
    expect(screen.getByRole("link", { name: "Browse starter lists" })).toHaveAttribute("href", "/starter-lists");
    expect(screen.queryByRole("link", { name: /Discover/ })).not.toBeInTheDocument();
  });

  test("sends signed-in readers back to Discover", () => {
    render(() => <PeopleUnavailable where="app" />);
    expect(screen.getByRole("link", { name: "Find people on Discover" })).toHaveAttribute("href", "/app/discover/people");
  });
});

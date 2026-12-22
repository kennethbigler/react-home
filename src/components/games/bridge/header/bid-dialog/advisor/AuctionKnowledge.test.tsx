import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import AuctionKnowledge from "./AuctionKnowledge";

describe("games | bridge | AuctionKnowledge", () => {
  it("shows partner's promised range and our combined HCP", () => {
    render(
      <AuctionKnowledge
        state={{
          myPosition: 3,
          completedRounds: [],
          currentRound: { 1: "1♥", 2: "Pass" },
        }}
        myHcp={11}
      />,
    );
    expect(screen.getByText("What We Know So Far")).toBeInTheDocument();
    expect(screen.getByText("Partner:")).toBeInTheDocument();
    expect(screen.getByText(/10–21 HCP/)).toBeInTheDocument();
    expect(screen.getByText(/21–32 HCP combined/)).toBeInTheDocument();
  });

  it("renders nothing before anyone has bid", () => {
    const { container } = render(
      <AuctionKnowledge
        state={{ myPosition: 1, completedRounds: [], currentRound: {} }}
        myHcp={10}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});

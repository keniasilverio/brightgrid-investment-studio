import { describe, expect, it } from "vitest";
import { annual, quarterly, exposure } from "@/lib/market-data";
describe("German power market", () => {
  it("keeps headline totals distinct from equivalent hours", () => {
    expect(annual[2].hours).toBe(573);
    expect(quarterly.reduce((n,q)=>n+q.current,0)/4).toBe(463.25);
    expect(quarterly.reduce((n,q)=>n+q.previous,0)/4).toBe(525);
  });
  it("models generation-weighted exposure", () => {
    expect(exposure(10000,10,80,0)).toEqual({exposedMwh:1000,baseRevenue:800000,delta:80000,remaining:720000,lossPct:10});
    expect(exposure(10000,10,80,-20)?.delta).toBe(100000);
  });
  it("rejects invalid assumptions", () => {
    expect(exposure(1,101,80,0)).toBeNull();
    expect(exposure(-1,10,80,0)).toBeNull();
    expect(exposure(1,NaN,80,0)).toBeNull();
  });
});

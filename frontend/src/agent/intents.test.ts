import { describe, expect, it } from "vitest";
import { inferAgentIntent } from "@/agent/intents";

describe("inferAgentIntent", () => {
  it("should route overview questions to overview", () => {
    expect(inferAgentIntent("分析这张图")).toBe("overview");
  });

  it("should route mineral questions to classification", () => {
    expect(inferAgentIntent("这是什么矿物？")).toBe("classification");
  });

  it("should route ooid segmentation questions to segmentation", () => {
    expect(inferAgentIntent("分割出鲕粒并告诉我数量")).toBe("segmentation");
  });
});

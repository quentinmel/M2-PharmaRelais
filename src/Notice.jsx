import { Callout, Text } from "@radix-ui/themes";

const COLORS = {
  error: "red",
  warning: "orange",
  success: "green",
  info: "blue",
};

export default function Notice({ problem, kind = "error" }) {
  if (!problem) return null;
  return (
    <Callout.Root color={COLORS[kind] ?? "red"} role={kind === "error" ? "alert" : "status"}>
      <Callout.Text weight="medium">{problem.title}</Callout.Text>
      {problem.detail ? <Text as="p" size="2">{problem.detail}</Text> : null}
    </Callout.Root>
  );
}

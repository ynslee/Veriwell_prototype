/** Compile only: never import this module into the application. */
import { Container, Grid, Row, Screen, Section, Stack, Text } from "../components/ui";
import type { Breakpoint } from "../constants/tokens";
import { useBreakpoint } from "../hooks/useBreakpoint";

export function ValidPrimitiveProps() {
  const { breakpoint, isAtLeast } = useBreakpoint();
  const current: Breakpoint = breakpoint;
  isAtLeast(current);
  return <Screen maxWidth="dashboard" edges={["left", "right"]}>
    <Container maxWidth="form"><Section maxWidth="reading">
      <Stack gap="section"><Row gap="xs" wrap>
        <Text variant="body-lg" weight="semibold" tone="muted">Copy</Text>
        <Text variant="reading" constrained maxFontSizeMultiplier={2}>7.2</Text>
      </Row></Stack>
      <Grid cols={{ base: 1, md: 2, lg: 3, xl: 6 }} gap="lg"><Text>Card</Text></Grid>
    </Section></Container>
  </Screen>;
}

export function InvalidPrimitiveProps() {
  // @ts-expect-error Typography variants must come from the token source.
  const text = <Text variant="giant">Copy</Text>;
  // @ts-expect-error Weight is semantic, not an arbitrary numeric string.
  const weight = <Text weight="500">Copy</Text>;
  // @ts-expect-error Tone must be a supported semantic role.
  const tone = <Text tone="pink">Copy</Text>;
  // @ts-expect-error Gaps must be named spacing tokens.
  const gap = <Stack gap={14} />;
  // @ts-expect-error Unsupported spacing names must not widen to string.
  const row = <Row gap="medium" />;
  // @ts-expect-error Column counts are bounded integers.
  const columns = <Grid cols={{ base: 1, md: 7 }}>{null}</Grid>;
  // @ts-expect-error A responsive grid must define its base count.
  const base = <Grid cols={{ md: 2 }}>{null}</Grid>;
  // @ts-expect-error Breakpoint names come from the shared scale.
  const breakpoint = <Grid cols={{ base: 1, tablet: 2 }}>{null}</Grid>;
  // @ts-expect-error Content limits must be named tokens.
  const container = <Container maxWidth={600} />;
  // @ts-expect-error Section preserves Container's typed limits.
  const section = <Section maxWidth="huge" />;
  // @ts-expect-error Screen preserves the same typed limits.
  const screen = <Screen maxWidth="wide">{null}</Screen>;
  return <>{text}{weight}{tone}{gap}{row}{columns}{base}{breakpoint}{container}{section}{screen}</>;
}

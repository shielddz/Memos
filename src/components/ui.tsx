import { Image } from "expo-image";
import { ArrowLeft, LucideIcon } from "lucide-react-native";
import { forwardRef, ReactNode, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  PressableProps,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputInstance,
  TextInputProps,
  TextProps,
  TextStyle,
  useWindowDimensions,
  View,
  ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { avatarUrl, User } from "@/lib/api";
import { fonts, space, TOUCH, type, useTheme } from "@/lib/theme";
import { goBack } from "@/lib/nav";

// ---------- Text ----------

type Variant = "display" | "title" | "lead" | "body" | "ui" | "uiBold" | "small" | "caption";

export function T({
  variant = "ui",
  muted,
  color,
  style,
  ...rest
}: TextProps & { variant?: Variant; muted?: boolean; color?: string }) {
  const c = useTheme();
  const base: Record<Variant, TextStyle> = {
    display: { fontFamily: fonts.bodyBold, fontSize: type.display, lineHeight: type.display * 1.15, letterSpacing: -0.5 },
    title: { fontFamily: fonts.bodyBold, fontSize: type.title, lineHeight: type.title * 1.25 },
    lead: { fontFamily: fonts.body, fontSize: type.lead, lineHeight: type.lead * 1.5 },
    body: { fontFamily: fonts.body, fontSize: type.body, lineHeight: type.body * 1.6 },
    ui: { fontFamily: fonts.ui, fontSize: type.body, lineHeight: type.body * 1.4 },
    uiBold: { fontFamily: fonts.uiBold, fontSize: type.body, lineHeight: type.body * 1.4 },
    small: { fontFamily: fonts.ui, fontSize: type.small, lineHeight: type.small * 1.4 },
    caption: { fontFamily: fonts.ui, fontSize: type.caption, lineHeight: type.caption * 1.4 },
  };
  return <Text style={[base[variant], { color: color ?? (muted ? c.inkMuted : c.ink) }, style]} {...rest} />;
}

// ---------- Buttons ----------

type ButtonProps = Omit<PressableProps, "style" | "children"> & {
  label: string;
  kind?: "primary" | "secondary" | "quiet" | "danger";
  icon?: LucideIcon;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
};

export function Button({ label, kind = "primary", icon: Icon, loading, disabled, style, compact, ...rest }: ButtonProps) {
  const c = useTheme();
  const palette = {
    primary: { bg: c.ink, fg: c.onInk, border: c.ink },
    secondary: { bg: "transparent", fg: c.ink, border: c.border },
    quiet: { bg: "transparent", fg: c.ink, border: "transparent" },
    danger: { bg: "transparent", fg: c.danger, border: c.danger },
  }[kind];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      style={({ pressed }) => [
        styles.button,
        compact && { paddingHorizontal: space.md },
        { backgroundColor: palette.bg, borderColor: palette.border, opacity: off ? 0.55 : pressed ? 0.8 : 1 },
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        Icon && <Icon size={18} color={palette.fg} strokeWidth={2.2} />
      )}
      <T variant="uiBold" color={palette.fg}>
        {label}
      </T>
    </Pressable>
  );
}

export function IconButton({
  icon: Icon,
  label,
  onPress,
  color,
  size = 22,
  active,
  disabled,
  style,
}: {
  icon: LucideIcon;
  label: string;
  onPress?: () => void;
  color?: string;
  size?: number;
  active?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active, disabled }}
      hitSlop={4}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        active && { backgroundColor: c.highlighter },
        { opacity: disabled ? 0.4 : pressed ? 0.6 : 1 },
        style,
      ]}
    >
      <Icon size={size} color={active ? c.onHighlighter : (color ?? c.ink)} strokeWidth={2} />
    </Pressable>
  );
}

/** A full-width row used in lists of settings and links. */
export function Row({
  icon: Icon,
  label,
  detail,
  onPress,
  right,
  danger,
}: {
  icon?: LucideIcon;
  label: string;
  detail?: string;
  onPress?: () => void;
  right?: ReactNode;
  danger?: boolean;
}) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.row, { borderBottomColor: c.rule, opacity: pressed ? 0.6 : 1 }]}
    >
      {Icon && <Icon size={20} color={danger ? c.danger : c.inkMuted} />}
      <View style={{ flex: 1 }}>
        <T color={danger ? c.danger : undefined}>{label}</T>
        {detail ? (
          <T variant="small" muted numberOfLines={2}>
            {detail}
          </T>
        ) : null}
      </View>
      {right}
    </Pressable>
  );
}

// ---------- Inputs ----------

export const Field = forwardRef<TextInputInstance, TextInputProps & { label: string; hint?: string; error?: string }>(
  function Field({ label, hint, error, style, ...rest }, ref) {
    const c = useTheme();
    return (
      <View style={{ gap: space.xs }}>
        <T variant="uiBold" nativeID={`${label}-label`}>
          {label}
        </T>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityLabelledBy={`${label}-label`}
          placeholderTextColor={c.inkMuted}
          style={[
            styles.input,
            { backgroundColor: c.surface, borderColor: error ? c.danger : c.border, color: c.ink },
            style,
          ]}
          {...rest}
        />
        {error ? (
          <T variant="small" color={c.danger} accessibilityLiveRegion="polite">
            {error}
          </T>
        ) : hint ? (
          <T variant="small" muted>
            {hint}
          </T>
        ) : null}
      </View>
    );
  },
);

// ---------- Tags ----------

/** Tags are drawn as a highlighter swipe across the word, not as pills. */
export function Tag({
  tag,
  onPress,
  selected,
  label,
}: {
  tag: string;
  onPress?: () => void;
  selected?: boolean;
  /** Spoken label; defaults to "Tag <name>". */
  label?: string;
}) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? `Tag ${tag}`}
      accessibilityState={{ selected }}
      onPress={onPress}
      hitSlop={{ top: 10, bottom: 10 }}
      style={({ pressed }) => [
        styles.tag,
        {
          backgroundColor: selected ? c.ink : c.highlighter,
          opacity: pressed ? 0.7 : 1,
          transform: [{ rotate: "-0.6deg" }],
        },
      ]}
    >
      <T variant="small" color={selected ? c.onInk : c.onHighlighter} style={{ fontFamily: fonts.uiBold }}>
        #{tag}
      </T>
    </Pressable>
  );
}

/** A selectable filter chip (views, visibility, quick filters). */
export function Chip({
  label,
  selected,
  onPress,
  icon,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: ReactNode;
}) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? c.highlighter : "transparent",
          borderColor: selected ? c.highlighter : c.border,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      {icon}
      <T variant="small" color={selected ? c.onHighlighter : c.ink} style={selected && { fontFamily: fonts.uiBold }}>
        {label}
      </T>
    </Pressable>
  );
}

// ---------- Layout ----------

export function Screen({
  title,
  back = true,
  actions,
  children,
  scroll = true,
  contentStyle,
}: {
  title?: string;
  back?: boolean;
  actions?: ReactNode;
  children: ReactNode;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.paper, paddingTop: insets.top }}>
      {(title || back || actions) && (
        <View style={styles.header}>
          {back ? (
            <IconButton
              icon={ArrowLeft}
              label="Back"
              onPress={() => goBack()}
            />
          ) : (
            <View style={{ width: space.sm }} />
          )}
          <T variant="title" accessibilityRole="header" numberOfLines={1} style={{ flex: 1 }}>
            {title}
          </T>
          <View style={{ flexDirection: "row" }}>{actions}</View>
        </View>
      )}
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[{ padding: space.lg, paddingBottom: insets.bottom + space.xxl, gap: space.lg }, contentStyle]}
        >
          {children}
        </ScrollView>
      ) : (
        children
      )}
    </View>
  );
}

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 32 }}>
        <T variant="uiBold" accessibilityRole="header">
          {title}
        </T>
        {action}
      </View>
      {children}
    </View>
  );
}

export function Empty({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <View style={{ alignItems: "flex-start", gap: space.sm, paddingVertical: space.xxl, paddingHorizontal: space.lg }}>
      <T variant="title">{title}</T>
      {body ? (
        <T variant="body" muted style={{ maxWidth: 420 }}>
          {body}
        </T>
      ) : null}
      {action}
    </View>
  );
}

export function ErrorNote({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const c = useTheme();
  const message = error instanceof Error ? error.message : String(error);
  return (
    <View
      accessibilityRole="alert"
      style={{ borderLeftWidth: 3, borderLeftColor: c.danger, paddingLeft: space.md, paddingVertical: space.xs, gap: space.sm }}
    >
      <T color={c.danger}>{message}</T>
      {onRetry && <Button label="Try again" kind="secondary" compact onPress={onRetry} style={{ alignSelf: "flex-start" }} />}
    </View>
  );
}

export function Loading({ label = "Loading" }: { label?: string }) {
  const c = useTheme();
  return (
    <View style={{ padding: space.xxl, alignItems: "center" }} accessibilityLabel={label}>
      <ActivityIndicator color={c.ink} />
    </View>
  );
}

export function Avatar({ user, size = 32 }: { user?: User | null; size?: number }) {
  const c = useTheme();
  const uri = avatarUrl(user);
  const initial = (user?.displayName || user?.username || "?").slice(0, 1).toUpperCase();
  if (uri)
    return (
      <Image
        source={{ uri }}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.sunken }}
        accessibilityIgnoresInvertColors
      />
    );
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: c.sunken,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <T variant="uiBold" style={{ fontSize: size * 0.45, lineHeight: size * 0.6 }}>
        {initial}
      </T>
    </View>
  );
}

/** Bottom sheet built on Modal so it works the same in Expo Go and production builds. */
export function Sheet({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [progress] = useState(() => new Animated.Value(0));
  // Stay mounted while the closing animation runs.
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (!mounted) return;
    const anim = Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: visible ? 240 : 180,
      easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: Platform.OS !== "web",
    });
    anim.start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
    return () => anim.stop();
  }, [visible, mounted, progress]);

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        {/* The dimmed backdrop fades in place; only the panel slides. */}
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: progress }]}>
          <Pressable
            style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(10,12,30,0.45)" }]}
            onPress={onClose}
            accessibilityLabel="Close"
            accessibilityRole="button"
          />
        </Animated.View>
        <View style={{ flex: 1 }} pointerEvents="box-none" />
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: c.surface,
              paddingBottom: insets.bottom + space.lg,
              borderColor: c.rule,
              transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) }],
            },
          ]}
        >
          <View style={[styles.grabber, { backgroundColor: c.border }]} />
          {title ? (
            <T variant="title" accessibilityRole="header" style={{ marginBottom: space.sm }}>
              {title}
            </T>
          ) : null}
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: space.xs }}>
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function SheetItem({
  icon: Icon,
  label,
  onPress,
  danger,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.sheetItem, { backgroundColor: pressed ? c.sunken : "transparent" }]}
    >
      <Icon size={20} color={danger ? c.danger : c.ink} />
      <T color={danger ? c.danger : undefined}>{label}</T>
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  button: {
    minHeight: TOUCH,
    paddingHorizontal: space.xl,
    borderRadius: 999,
    borderWidth: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
  },
  iconButton: {
    width: TOUCH,
    height: TOUCH,
    borderRadius: TOUCH / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  row: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  input: {
    minHeight: TOUCH,
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: space.md,
    fontFamily: fonts.ui,
    fontSize: type.body,
  },
  tag: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderTopLeftRadius: 3,
    borderBottomRightRadius: 3,
    borderTopRightRadius: 8,
    borderBottomLeftRadius: 8,
    alignSelf: "flex-start",
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: space.md,
    borderRadius: 999,
    borderWidth: 1.5,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: space.xs,
    paddingRight: space.sm,
    minHeight: 56,
    gap: space.xs,
  },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.lg,
    paddingTop: space.sm,
    maxHeight: "85%",
  },
  grabber: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, marginBottom: space.md },
  sheetItem: {
    minHeight: TOUCH + 4,
    flexDirection: "row",
    alignItems: "center",
    gap: space.lg,
    paddingHorizontal: space.sm,
    borderRadius: 12,
  },
});

import { Image } from "expo-image";
import * as WebBrowser from "expo-web-browser";
import { Check } from "lucide-react-native";
import { marked, Token, Tokens } from "marked";
import { Fragment, memo, ReactNode, useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextStyle, View } from "react-native";
import { authHeaders, getSession } from "@/lib/api";
import { fonts, Palette, space, type, useTheme } from "@/lib/theme";

type Props = {
  content: string;
  onToggleTask?: (index: number) => void;
  onTagPress?: (tag: string) => void;
  /** Smaller type for comments and previews. */
  dense?: boolean;
};

const TAG_RE = /(^|[\s(（])#([\p{L}\p{N}_\-/]+)/gu;

const unescape = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

const openLink = (href: string) => {
  const url = href.startsWith("/") ? `${getSession().baseUrl}${href}` : href;
  void WebBrowser.openBrowserAsync(url);
};

function Markdown({ content, onToggleTask, onTagPress, dense }: Props) {
  const c = useTheme();
  const tokens = useMemo(() => marked.lexer(content, { gfm: true, breaks: true }), [content]);
  const ctx: Ctx = { c, taskIndex: { n: 0 }, onToggleTask, onTagPress, dense: !!dense };
  return <View style={{ gap: dense ? space.sm : space.md }}>{tokens.map((t, i) => block(t, i, ctx))}</View>;
}

export default memo(Markdown);

type Ctx = {
  c: Palette;
  taskIndex: { n: number };
  onToggleTask?: (i: number) => void;
  onTagPress?: (tag: string) => void;
  dense: boolean;
};

const bodyStyle = (ctx: Ctx): TextStyle => {
  const size = ctx.dense ? type.small + 1 : type.body;
  return { fontFamily: fonts.body, fontSize: size, lineHeight: size * 1.6, color: ctx.c.ink };
};

function block(t: Token, key: number, ctx: Ctx): ReactNode {
  const { c } = ctx;
  switch (t.type) {
    case "space":
      return null;
    case "heading": {
      const h = t as Tokens.Heading;
      const size = [0, type.title, type.lead + 1, type.lead, type.body, type.body, type.body][h.depth] ?? type.body;
      return (
        <Text
          key={key}
          accessibilityRole="header"
          style={[bodyStyle(ctx), { fontFamily: fonts.bodyBold, fontSize: size, lineHeight: size * 1.3 }]}
        >
          {inline(h.tokens, ctx)}
        </Text>
      );
    }
    case "paragraph": {
      const p = t as Tokens.Paragraph;
      const images = p.tokens.filter((x) => x.type === "image") as Tokens.Image[];
      const rest = p.tokens.filter((x) => x.type !== "image");
      const hasText = rest.some((x) => !(x.type === "text" && !x.raw.trim()) && x.type !== "br");
      return (
        <View key={key} style={{ gap: space.sm }}>
          {hasText && <Text style={bodyStyle(ctx)}>{inline(rest, ctx)}</Text>}
          {images.map((img, i) => (
            <MarkdownImage key={i} href={img.href} alt={img.text} />
          ))}
        </View>
      );
    }
    case "list": {
      const l = t as Tokens.List;
      return (
        <View key={key} style={{ gap: 2 }}>
          {l.items.map((item, i) => listItem(item, i, l, ctx))}
        </View>
      );
    }
    case "code": {
      const code = t as Tokens.Code;
      return (
        <ScrollView
          key={key}
          horizontal
          style={{ backgroundColor: c.sunken, borderRadius: 10 }}
          contentContainerStyle={{ padding: space.md }}
          accessibilityLabel={`Code${code.lang ? ` in ${code.lang}` : ""}`}
        >
          <Text selectable style={{ fontFamily: fonts.mono, fontSize: type.small, lineHeight: type.small * 1.5, color: c.ink }}>
            {code.text}
          </Text>
        </ScrollView>
      );
    }
    case "blockquote": {
      const q = t as Tokens.Blockquote;
      return (
        <View key={key} style={{ borderLeftWidth: 3, borderLeftColor: c.border, paddingLeft: space.md }}>
          <View style={{ gap: space.sm, opacity: 0.85 }}>
            {q.tokens.map((x, i) => block(x, i, { ...ctx }))}
          </View>
        </View>
      );
    }
    case "hr":
      return <View key={key} style={{ height: 1, backgroundColor: c.rule, marginVertical: space.xs }} />;
    case "table": {
      const tb = t as Tokens.Table;
      const cell = (cellTokens: Token[], header: boolean, i: number) => (
        <View key={i} style={[styles.cell, { borderColor: c.rule, backgroundColor: header ? c.sunken : "transparent" }]}>
          <Text style={[bodyStyle({ ...ctx, dense: true }), header && { fontFamily: fonts.bodyBold }]}>
            {inline(cellTokens, ctx)}
          </Text>
        </View>
      );
      return (
        <ScrollView key={key} horizontal>
          <View style={{ borderWidth: StyleSheet.hairlineWidth, borderColor: c.rule, borderRadius: 6 }}>
            <View style={{ flexDirection: "row" }}>{tb.header.map((h, i) => cell(h.tokens, true, i))}</View>
            {tb.rows.map((r, ri) => (
              <View key={ri} style={{ flexDirection: "row" }}>
                {r.map((x, i) => cell(x.tokens, false, i))}
              </View>
            ))}
          </View>
        </ScrollView>
      );
    }
    case "html":
    case "text":
      return (
        <Text key={key} style={bodyStyle(ctx)}>
          {"tokens" in t && t.tokens ? inline(t.tokens, ctx) : withTags(unescape(t.raw), ctx, key)}
        </Text>
      );
    default:
      return "raw" in t ? (
        <Text key={key} style={bodyStyle(ctx)}>
          {t.raw}
        </Text>
      ) : null;
  }
}

function listItem(item: Tokens.ListItem, i: number, list: Tokens.List, ctx: Ctx) {
  const { c } = ctx;
  const content = item.tokens.filter((x) => x.type !== "checkbox");
  const children = content.map((x, k) =>
    x.type === "text" ? (
      <Text key={k} style={[bodyStyle(ctx), item.task && item.checked && { color: c.done, textDecorationLine: "line-through" }]}>
        {"tokens" in x && x.tokens ? inline(x.tokens, ctx) : unescape(x.raw)}
      </Text>
    ) : (
      block(x, k, ctx)
    ),
  );

  if (item.task) {
    const index = ctx.taskIndex.n++;
    const label = item.text.split("\n")[0];
    const toggle = ctx.onToggleTask ? () => ctx.onToggleTask!(index) : undefined;
    return (
      <Pressable
        key={i}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: !!item.checked, disabled: !toggle }}
        accessibilityLabel={label}
        onPress={toggle}
        disabled={!toggle}
        style={{ flexDirection: "row", gap: space.sm, alignItems: "flex-start", minHeight: 32 }}
      >
        <View
          style={[
            styles.box,
            {
              borderColor: item.checked ? c.ink : c.border,
              backgroundColor: item.checked ? c.ink : "transparent",
              marginTop: ctx.dense ? 3 : 4,
            },
          ]}
        >
          {item.checked && <Check size={14} color={c.onInk} strokeWidth={3} />}
        </View>
        <View style={{ flex: 1, gap: 2 }}>{children}</View>
      </Pressable>
    );
  }

  const start = typeof list.start === "number" ? list.start : 1;
  return (
    <View key={i} style={{ flexDirection: "row", gap: space.sm }}>
      <Text style={[bodyStyle(ctx), { color: c.inkMuted, minWidth: list.ordered ? 22 : 12 }]}>
        {list.ordered ? `${start + i}.` : "•"}
      </Text>
      <View style={{ flex: 1, gap: 2 }}>{children}</View>
    </View>
  );
}

function inline(tokens: Token[] | undefined, ctx: Ctx): ReactNode {
  if (!tokens) return null;
  const { c } = ctx;
  return tokens.map((t, i) => {
    switch (t.type) {
      case "text":
      case "escape":
        return "tokens" in t && t.tokens?.length ? (
          <Fragment key={i}>{inline(t.tokens, ctx)}</Fragment>
        ) : (
          <Fragment key={i}>{withTags(unescape((t as Tokens.Text).text), ctx, i)}</Fragment>
        );
      case "strong":
        return (
          <Text key={i} style={{ fontFamily: fonts.bodyBold }}>
            {inline((t as Tokens.Strong).tokens, ctx)}
          </Text>
        );
      case "em":
        return (
          <Text key={i} style={{ fontFamily: fonts.bodyItalic }}>
            {inline((t as Tokens.Em).tokens, ctx)}
          </Text>
        );
      case "del":
        return (
          <Text key={i} style={{ textDecorationLine: "line-through", color: c.inkMuted }}>
            {inline((t as Tokens.Del).tokens, ctx)}
          </Text>
        );
      case "codespan":
        return (
          <Text key={i} style={{ fontFamily: fonts.mono, fontSize: type.small, backgroundColor: c.sunken }}>
            {" "}
            {unescape((t as Tokens.Codespan).text)}{" "}
          </Text>
        );
      case "link": {
        const l = t as Tokens.Link;
        return (
          <Text
            key={i}
            accessibilityRole="link"
            onPress={() => openLink(l.href)}
            style={{ color: c.link, textDecorationLine: "underline" }}
          >
            {inline(l.tokens, ctx)}
          </Text>
        );
      }
      case "br":
        return "\n";
      case "image":
        return null;
      default:
        return <Fragment key={i}>{unescape(t.raw)}</Fragment>;
    }
  });
}

/** Splits plain text so `#tags` render as highlighter marks. */
function withTags(text: string, ctx: Ctx, key: number | string): ReactNode {
  const { c } = ctx;
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(TAG_RE)) {
    const start = m.index! + m[1].length;
    if (start > last) out.push(text.slice(last, start));
    const tag = m[2];
    out.push(
      <Text
        key={`${key}-${start}`}
        accessibilityRole={ctx.onTagPress ? "link" : undefined}
        accessibilityLabel={`Tag ${tag}`}
        onPress={ctx.onTagPress ? () => ctx.onTagPress!(tag) : undefined}
        style={{ backgroundColor: c.highlighter, color: c.onHighlighter, fontFamily: fonts.uiBold }}
      >
        {`\u202F#${tag}\u202F`}
      </Text>,
    );
    last = start + tag.length + 1;
  }
  if (last === 0) return text;
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function MarkdownImage({ href, alt }: { href: string; alt: string }) {
  const c = useTheme();
  const base = getSession().baseUrl;
  const uri = href.startsWith("/") ? `${base}${href}` : href;
  const sameServer = uri.startsWith(base);
  return (
    <Image
      source={{ uri, headers: sameServer ? authHeaders() : undefined }}
      accessibilityLabel={alt || "Image"}
      contentFit="cover"
      style={{ width: "100%", aspectRatio: 4 / 3, borderRadius: 12, backgroundColor: c.sunken }}
    />
  );
}

const styles = StyleSheet.create({
  box: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  cell: {
    minWidth: 90,
    paddingHorizontal: space.sm,
    paddingVertical: 6,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});

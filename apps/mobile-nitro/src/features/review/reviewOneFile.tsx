import { useAtomValue } from "@effect/atom-react";
import { msg } from "gt-i18n";
import { Text, View } from "nitro-ui-renderer";

import { m as mNow, useMessages } from "../../i18n/messages.ts";
import { preferencesAtom, savePreferences } from "../../state/preferences.ts";
import { Icon } from "../../ui/Icon.tsx";
import { Pressable } from "../../ui/Pressable.tsx";
import { useSafeArea } from "../../ui/safeArea.ts";
import { type Theme, useTheme } from "../../ui/theme.ts";
import { chooseOption } from "../../ui/uikit.ts";
import type { ReviewRenderableFile } from "./reviewModel.ts";

export function useReviewOneFilePreference() {
  const oneFile = useAtomValue(preferencesAtom, (preferences) => preferences.reviewOneFile);
  return {
    oneFile,
    toggle: () => void savePreferences({ reviewOneFile: !oneFile }),
  };
}

const CHANGE_STATUS = {
  change: { label: msg({ context: "changed file status" })`Modified`, color: "secondary" },
  new: { label: msg({ context: "changed file status" })`Added`, color: "online" },
  deleted: { label: msg({ context: "changed file status" })`Deleted`, color: "danger" },
  "rename-pure": { label: msg({ context: "changed file status" })`Renamed`, color: "secondary" },
  "rename-changed": {
    label: msg({ context: "changed file status" })`Renamed`,
    color: "secondary",
  },
} as const satisfies Record<
  ReviewRenderableFile["changeType"],
  { readonly label: unknown; readonly color: keyof Theme }
>;

export function ReviewFileStatus(props: {
  readonly changeType: ReviewRenderableFile["changeType"];
}) {
  const theme = useTheme();
  const m = useMessages();
  const status = CHANGE_STATUS[props.changeType];
  return (
    <Text fontSize={12} fontWeight="medium" color={theme[status.color]}>
      {m(status.label)}
    </Text>
  );
}

export function chooseReviewFile(input: {
  readonly files: ReadonlyArray<ReviewRenderableFile>;
  readonly viewedIds: ReadonlySet<string>;
  readonly showStatus: boolean;
  readonly onSelectFile: (file: ReviewRenderableFile) => void;
}): void {
  void chooseOption(
    mNow(msg("Jump to file")),
    input.files.map((file) => ({
      title: [
        file.path,
        ...(input.showStatus ? [mNow(CHANGE_STATUS[file.changeType].label)] : []),
        `+${file.additions} −${file.deletions}`,
      ].join("  "),
      selected: input.viewedIds.has(file.id),
    })),
  ).then((index) => {
    const file = input.files[index];
    if (file !== undefined) input.onSelectFile(file);
  });
}

function StepButton(props: {
  readonly icon: string;
  readonly label: string;
  readonly file: ReviewRenderableFile | undefined;
  readonly onSelectFile: (file: ReviewRenderableFile) => void;
}) {
  const theme = useTheme();
  const { file } = props;
  return (
    <Pressable
      accessibilityTitle={props.label}
      disabled={file === undefined}
      onPress={() => file && props.onSelectFile(file)}
      layout={{ width: 44, height: 48, alignItems: "center", justifyContent: "center" }}
      style={{ opacity: file === undefined ? 0.35 : 1 }}
    >
      <Icon name={props.icon} size={16} color={theme.foreground} />
    </Pressable>
  );
}

export function ReviewFileStepper(props: {
  readonly files: ReadonlyArray<ReviewRenderableFile>;
  readonly path: string;
  readonly onSelectFile: (file: ReviewRenderableFile) => void;
  readonly onOpenFiles: () => void;
}) {
  const theme = useTheme();
  const m = useMessages();
  const insets = useSafeArea("top");
  const files = [...new Map(props.files.map((file) => [file.path, file])).values()];
  const index = files.findIndex((file) => file.path === props.path);
  const file = files[index];
  return (
    <View layout={{ paddingTop: insets.top }} style={{ background: theme.screen }}>
      {file === undefined ? null : (
        <View layout={{ flexDirection: "row", alignItems: "center", paddingLeft: 16 }}>
          <Pressable
            onPress={props.onOpenFiles}
            layout={{
              flex: 1,
              minHeight: 48,
              justifyContent: "center",
              gap: 2,
              paddingTop: 4,
              paddingBottom: 4,
            }}
          >
            <Text
              fontSize={13}
              fontWeight="medium"
              color={theme.foreground}
              numberOfLines={1}
              iosRenderer="core-text"
            >
              {file.path}
            </Text>
            <View layout={{ flexDirection: "row", gap: 8 }}>
              <ReviewFileStatus changeType={file.changeType} />
              <Text fontSize={12} color={theme.secondary}>
                {m(msg`${{ position: index + 1 }} of ${{ total: files.length }}`)}
              </Text>
            </View>
          </Pressable>
          <StepButton
            icon="chevron.left"
            label={m(msg("Previous file"))}
            file={files[index - 1]}
            onSelectFile={props.onSelectFile}
          />
          <StepButton
            icon="chevron.right"
            label={m(msg("Next file"))}
            file={files[index + 1]}
            onSelectFile={props.onSelectFile}
          />
        </View>
      )}
    </View>
  );
}

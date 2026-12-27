import { useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { msg, useGT, useMessages } from "gt-react-native";
import { Pressable, View } from "react-native";

import { AppText as Text } from "../../components/ui/AppText";
import { IconButton } from "../../components/ui/IconButton";
import { mobilePreferencesAtom, saveMobilePreferences } from "../../state/preferences";
import { useAtomCommand } from "../../state/use-atom-command";
import type { ReviewRenderableFile } from "./reviewModel";

export function useReviewOneFilePreference() {
  const preferences = useAtomValue(mobilePreferencesAtom);
  const savePreferences = useAtomCommand(saveMobilePreferences);
  const oneFile = AsyncResult.isSuccess(preferences) && preferences.value.reviewOneFile === true;
  return {
    oneFile,
    toggle: () => {
      void savePreferences({ reviewOneFile: !oneFile });
    },
  };
}

const CHANGE_STATUS = {
  change: {
    label: msg({ context: "changed file status" })`Modified`,
    className: "text-foreground-muted",
  },
  new: {
    label: msg({ context: "changed file status" })`Added`,
    className: "text-adaptive-emerald-700-300",
  },
  deleted: {
    label: msg({ context: "changed file status" })`Deleted`,
    className: "text-adaptive-rose-700-300",
  },
  "rename-pure": {
    label: msg({ context: "changed file status" })`Renamed`,
    className: "text-foreground-muted",
  },
  "rename-changed": {
    label: msg({ context: "changed file status" })`Renamed`,
    className: "text-foreground-muted",
  },
} as const satisfies Record<ReviewRenderableFile["changeType"], unknown>;

export function ReviewFileStatus(props: {
  readonly changeType: ReviewRenderableFile["changeType"];
}) {
  const m = useMessages();
  const status = CHANGE_STATUS[props.changeType];
  return <Text className={`text-2xs font-t3-medium ${status.className}`}>{m(status.label)}</Text>;
}

export function ReviewFileStepper(props: {
  readonly files: ReadonlyArray<ReviewRenderableFile>;
  readonly path: string;
  readonly onSelectFile: (file: ReviewRenderableFile) => void;
  readonly onOpenFiles: () => void;
}) {
  const gt = useGT();
  const files = [...new Map(props.files.map((file) => [file.path, file])).values()];
  const index = files.findIndex((file) => file.path === props.path);
  const file = files[index];
  if (!file) return null;
  const previous = files[index - 1];
  const next = files[index + 1];
  return (
    <View className="flex-row items-center border-b border-border bg-card pl-4">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={gt`Changed files`}
        accessibilityValue={{ text: file.path }}
        className="min-h-12 min-w-0 flex-1 justify-center py-1 active:opacity-70"
        onPress={props.onOpenFiles}
      >
        <Text
          className="text-xs font-t3-medium text-foreground"
          numberOfLines={1}
          ellipsizeMode="middle"
        >
          {file.path}
        </Text>
        <View className="flex-row gap-2">
          <ReviewFileStatus changeType={file.changeType} />
          <Text className="text-2xs text-foreground-muted">
            {gt`${{ position: index + 1 }} of ${{ total: files.length }}`}
          </Text>
        </View>
      </Pressable>
      <IconButton
        icon="chevron.left"
        accessibilityLabel={gt`Previous file`}
        disabled={!previous}
        onPress={() => previous && props.onSelectFile(previous)}
      />
      <IconButton
        icon="chevron.right"
        accessibilityLabel={gt`Next file`}
        disabled={!next}
        onPress={() => next && props.onSelectFile(next)}
      />
    </View>
  );
}

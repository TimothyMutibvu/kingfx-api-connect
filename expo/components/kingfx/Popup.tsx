import { Modal, Pressable, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";

export type PopupContent = { title: string; code?: string | null; message: string; note?: string | null };

/** A centred message the person must dismiss, used for broker errors. */
export function Popup({ content, onClose }: { content: PopupContent | null; onClose: () => void }) {
  return (
    <Modal visible={content !== null} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable accessibilityLabel="Dismiss" onPress={onClose} className="flex-1 items-center justify-center bg-black/70 px-margin">
        <Pressable accessibilityRole="alert" onPress={() => undefined} className="w-full max-w-[420px] gap-item rounded-card bg-card p-inset">
          <Text accessibilityRole="header" className="text-[20px] font-bold">
            {content?.title}
          </Text>
          {content?.code ? (
            <Text selectable className="text-[15px] font-semibold text-destructive">
              Error code: {content.code}
            </Text>
          ) : null}
          <Text className="text-[15px] leading-[21px]">{content?.message}</Text>
          {content?.note ? <Text className="text-[15px] font-semibold leading-[21px] text-primary">{content.note}</Text> : null}
          <Button onPress={onClose}>OK</Button>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

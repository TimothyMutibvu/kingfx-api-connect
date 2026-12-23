import { Text } from "@/components/ui/Text";

export function Signature({ className = "" }: { className?: string }) {
  return (
    <Text variant="caption" className={`text-center text-[13px] italic ${className}`}>
      Created by T. Mutibvu
    </Text>
  );
}

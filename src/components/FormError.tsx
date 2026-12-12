import { Alert, AlertDescription } from "@/components/ui/alert";

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <Alert variant="destructive" className="border-destructive/30">
      <AlertDescription className="text-destructive">{message}</AlertDescription>
    </Alert>
  );
}

export function Notice({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <div role="status" className="rounded-lg border border-primary/25 bg-primary/5 px-4 py-3 text-sm">
      {message}
    </div>
  );
}

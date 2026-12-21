"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, PasswordInput, TextInput } from "@mantine/core";
import { IconBrandGoogleFilled } from "@tabler/icons-react";
import { authClient } from "@/lib/auth-client";
import {
  cardStyle,
  inputStyles,
  primaryButtonStyle,
  secondaryButtonStyle,
  ui,
} from "@/app/theme";

export default function LoginForm({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"password" | "google" | null>(null);

  const signInWithPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy("password");
    const { error } = await authClient.signIn.email({ email: email.trim(), password });
    if (error) {
      setError(
        error.status === 429
          ? "Too many attempts — wait a minute and try again."
          : "Wrong email or password."
      );
      setBusy(null);
      return;
    }
    router.replace("/");
    router.refresh();
  };

  const signInWithGoogle = async () => {
    setError(null);
    setBusy("google");
    const { error } = await authClient.signIn.social({
      provider: "google",
      callbackURL: "/",
      errorCallbackURL: "/login?error=google",
    });
    if (error) {
      setError("Google sign-in failed.");
      setBusy(null);
    }
  };

  const googleError =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("error");

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        background: ui.canvas,
        padding: 16,
      }}
    >
      <div style={{ ...cardStyle, width: "100%", maxWidth: 360, padding: 28 }}>
        <div style={{ fontSize: 18, fontWeight: 700, color: ui.ink }}>Masters Tracker</div>
        <div style={{ fontSize: 13, color: ui.muted, marginTop: 4, marginBottom: 22 }}>
          Sign in to continue
        </div>

        <form
          onSubmit={signInWithPassword}
          style={{ display: "flex", flexDirection: "column", gap: 12 }}
        >
          <TextInput
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
            styles={inputStyles}
          />
          <PasswordInput
            label="Password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.currentTarget.value)}
            styles={inputStyles}
          />
          {(error || googleError) && (
            <div style={{ fontSize: 13, color: ui.danger }}>
              {error ?? "Google sign-in failed — that account isn't allowed here."}
            </div>
          )}
          <Button
            type="submit"
            fullWidth
            radius={6}
            loading={busy === "password"}
            disabled={busy !== null}
            style={primaryButtonStyle}
            mt={4}
          >
            Sign in
          </Button>
        </form>

        {googleEnabled && (
          <>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                margin: "18px 0",
                color: ui.muted,
                fontSize: 12,
              }}
            >
              <div style={{ flex: 1, height: 1, background: ui.border }} />
              or
              <div style={{ flex: 1, height: 1, background: ui.border }} />
            </div>
            <Button
              fullWidth
              radius={6}
              variant="default"
              leftSection={<IconBrandGoogleFilled size={16} />}
              loading={busy === "google"}
              disabled={busy !== null}
              onClick={signInWithGoogle}
              style={secondaryButtonStyle}
            >
              Continue with Google
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

"use client";

import { useActionState, useState } from "react";
import type { LoginState } from "@/app/login/actions";
import { Button } from "../ui/button";
import { TextField } from "../ui/text-field";

type Action = (previous: LoginState, form: FormData) => Promise<LoginState>;

interface LoginFormProps {
  /** Where to go afterwards. The server checks it again. */
  readonly next: string;
  readonly requestCode: Action;
  readonly verifyCode: Action;
}

export function LoginForm({ next, requestCode, verifyCode }: LoginFormProps) {
  // One state for both steps. Which action runs depends on the step the form is showing.
  const [state, submit, isPending] = useActionState<LoginState, FormData>(
    (previous, form) => (form.has("code") ? verifyCode(previous, form) : requestCode(previous, form)),
    { step: "email" },
  );
  const [isStartingOver, setIsStartingOver] = useState(false);

  if (state.step === "code" && !isStartingOver) {
    return (
      <form key="code" action={submit} className="space-y-4">
        <p className="text-sm text-soft">
          If {state.email} can sign in here, an email is on its way. Type the code from it, or open its link
          in this browser.
        </p>
        <input type="hidden" name="email" value={state.email} />
        <input type="hidden" name="next" value={next} />
        <TextField
          label="Code from the email"
          name="code"
          error={state.error}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={12}
          autoFocus
          required
          className="figures text-lg tracking-[0.2em]"
        />
        <Button type="submit" look="primary" className="w-full" disabled={isPending}>
          {isPending ? "Checking" : "Sign in"}
        </Button>
        <Button className="w-full" onClick={() => setIsStartingOver(true)}>
          Use another address or send a new code
        </Button>
      </form>
    );
  }

  return (
    <form
      key="email"
      action={(form) => {
        setIsStartingOver(false);
        submit(form);
      }}
      className="space-y-4"
    >
      <TextField
        label="Email"
        name="email"
        type="email"
        error={state.step === "email" ? state.error : undefined}
        defaultValue={state.step === "code" ? state.email : undefined}
        autoComplete="email"
        required
      />
      <Button type="submit" look="primary" className="w-full" disabled={isPending}>
        {isPending ? "Sending" : "Email me a sign-in code"}
      </Button>
    </form>
  );
}

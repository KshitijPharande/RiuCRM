import { Suspense } from "react";
import type { Metadata } from "next";
import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { LogoutButton } from "@/components/auth/logout-button";
import { HorizonSettingsForm } from "@/components/ai/horizon-settings-form";
import { BusinessProfileForm } from "@/components/business-profile/business-profile-form";
import { InstallAppCard } from "@/components/pwa/install-app-card";
import { ReminderSettingsForm } from "@/components/reminders/reminder-settings-form";
import { ExportDataCard } from "@/components/settings/export-data-card";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getUserAndProfile } from "@/lib/queries/session";

export const metadata: Metadata = {
  title: "Settings — RiuCRM",
};

function SettingsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-36 animate-pulse rounded bg-muted" />
      <div className="h-96 w-full animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

async function SettingsContent() {
  const { user, profile } = await getUserAndProfile();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Settings
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Update your business profile, invoice details, and account.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Business Profile</CardTitle>
          <CardDescription>
            These details appear on your invoices and payment links.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <BusinessProfileForm
            mode="settings"
            initialProfile={profile}
            defaultEmail={user.email ?? ""}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Reminders &amp; Alerts</CardTitle>
          <CardDescription>
            Choose what appears in your once-per-session summary popup and when
            approvals or payments are flagged.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ReminderSettingsForm profile={profile} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Train Horizon AI</CardTitle>
          <CardDescription>
            Customize Horizon&apos;s standing workflow rules, client style
            notes, and personal notes from Kshitij.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <HorizonSettingsForm profile={profile} />
        </CardContent>
      </Card>

      <InstallAppCard />

      <ExportDataCard />

      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
          <CardDescription>
            Signed in as{" "}
            <span className="font-medium text-foreground">{user.email}</span>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <ChangePasswordForm />
          <div className="border-t border-border pt-4">
            <LogoutButton />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <SettingsContent />
    </Suspense>
  );
}

"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormGroup from "@mui/material/FormGroup";
import FormHelperText from "@mui/material/FormHelperText";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { formatPhone } from "@/domain/phone";
import { producersLeftWithoutReferent } from "@/domain/member-roles";
import { type AmapRoleName } from "@/domain/roles";
import type { FieldError, HouseholdMemberView, HouseholdView } from "@/server/households";
import type { RoleProducer } from "@/server/member-roles";
import {
  addMemberAction,
  resendInvitationAction,
  saveMemberRolesAction,
  setPrimaryContactAction,
  type AddMemberState,
} from "@/server/households-actions";
import { useSnackbar } from "../feedback/SnackbarProvider";
import { ChipPicker } from "../forms/ChipPicker";
import { SaveButton } from "../forms/SaveButton";
import { useUnsavedChanges } from "../forms/useUnsavedChanges";
import { CorrectEmailDialog } from "./CorrectEmailDialog";
import { ResetSecondFactorDialog } from "./ResetSecondFactorDialog";

const fullName = (m: { firstName: string; lastName: string }) =>
  `${m.firstName} ${m.lastName}`.trim();

/**
 * Onglet « Membres » de la fiche d'un foyer (story A2, ADR 0051) : membres, rôles, email,
 * deuxième vérification, contact principal, invitation, et ajout d'un membre.
 */
export function HouseholdMembers({
  amapSlug,
  household,
  roleProducers = [],
}: {
  amapSlug: string;
  household: HouseholdView;
  /** Producteurs actifs et leurs référents, pour la fenêtre « Rôles » (fiche #138). */
  roleProducers?: RoleProducer[];
}) {
  const t = useTranslations("Admin.household");
  const tl = useTranslations("Admin.households");
  const tc = useTranslations("Admin.correctEmail");
  const tf = useTranslations("Admin.resetSecondFactor");
  const tr = useTranslations("Admin.roles");
  const showSnackbar = useSnackbar();
  const [rolesOf, setRolesOf] = useState<HouseholdMemberView | null>(null);
  const [emailOf, setEmailOf] = useState<HouseholdMemberView | null>(null);
  const [factorOf, setFactorOf] = useState<HouseholdMemberView | null>(null);
  // Membres réinitialisés depuis l'affichage de la page : le bouton disparaît aussitôt, sans
  // recharger (il n'y a plus rien à réinitialiser).
  const [resetDone, setResetDone] = useState<ReadonlySet<string>>(new Set());
  const archived = household.archivedAt !== null;
  const ref = { amap: amapSlug, householdId: household.id };

  const makePrimary = async (member: HouseholdMemberView) => {
    const result = await setPrimaryContactAction({ ...ref, userId: member.userId });
    showSnackbar({
      message:
        result.status === "updated" ? t("primaryUpdated", { name: fullName(member) }) : t("error"),
    });
  };

  const resend = async (member: HouseholdMemberView) => {
    const result = await resendInvitationAction({ ...ref, userId: member.userId });
    showSnackbar({
      message:
        result.status === "sent" ? t("resent", { name: fullName(member) }) : t("resendFailed"),
    });
  };

  return (
    <>
      <Typography variant="h2" sx={{ mb: 1 }}>
        {t("membersTitle")}
      </Typography>
      <TableContainer sx={{ overflowX: "auto" }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell scope="col">{t("name")}</TableCell>
              <TableCell scope="col">{t("email")}</TableCell>
              <TableCell scope="col">{t("phone")}</TableCell>
              <TableCell scope="col">{t("status")}</TableCell>
              <TableCell scope="col">{t("roles")}</TableCell>
              {!archived && <TableCell scope="col">{t("actions")}</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {household.members.map((member) => {
              const name = fullName(member);
              return (
                <TableRow key={member.userId}>
                  <TableCell component="th" scope="row">
                    <Stack spacing={0.5} sx={{ alignItems: "flex-start" }}>
                      <span>{name}</span>
                      {member.isPrimary && (
                        <Chip size="small" variant="outlined" label={tl("primaryContact")} />
                      )}
                    </Stack>
                  </TableCell>
                  <TableCell>{member.email}</TableCell>
                  <TableCell>{member.phone ? formatPhone(member.phone) : ""}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      color={member.status === "active" ? "success" : "default"}
                      label={member.status === "active" ? tl("statusActive") : tl("statusInvited")}
                    />
                  </TableCell>
                  <TableCell>
                    <RoleNames roles={member.roles} />
                    {member.dutyExempt && (
                      <Typography
                        component="span"
                        variant="bodySmall"
                        sx={{ display: "block", color: "text.secondary" }}
                      >
                        {tr("dutyExemptShort")}
                      </Typography>
                    )}
                  </TableCell>
                  {!archived && (
                    <TableCell>
                      <Stack spacing={0.5} sx={{ alignItems: "flex-start" }}>
                        <Button
                          size="small"
                          onClick={() => setRolesOf(member)}
                          aria-label={t("editRolesOf", { name })}
                        >
                          {t("editRoles")}
                        </Button>
                        <Button
                          size="small"
                          onClick={() => setEmailOf(member)}
                          aria-label={tc("correctEmailOf", { name })}
                        >
                          {tc("correctEmail")}
                        </Button>
                        {/* Admin ou référent qui a un moyen de vérification, sauf soi-même (S10, #125). */}
                        {member.canResetSecondFactor && !resetDone.has(member.userId) && (
                          <Button
                            size="small"
                            onClick={() => setFactorOf(member)}
                            aria-label={tf("resetOf", { name })}
                          >
                            {tf("reset")}
                          </Button>
                        )}
                        {!member.isPrimary && (
                          <Button
                            size="small"
                            onClick={() => void makePrimary(member)}
                            aria-label={t("makePrimaryOf", { name })}
                          >
                            {t("makePrimary")}
                          </Button>
                        )}
                        {member.status === "invited" && (
                          <Button
                            size="small"
                            onClick={() => void resend(member)}
                            aria-label={t("resendOf", { name })}
                          >
                            {t("resend")}
                          </Button>
                        )}
                      </Stack>
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>

      {!archived && <AddMemberForm amapSlug={amapSlug} householdId={household.id} />}

      {rolesOf && (
        <RolesDialog
          key={rolesOf.userId}
          amapSlug={amapSlug}
          householdId={household.id}
          member={rolesOf}
          producers={roleProducers}
          onClose={() => setRolesOf(null)}
        />
      )}
      {emailOf && (
        <CorrectEmailDialog
          key={emailOf.userId}
          amapSlug={amapSlug}
          person={{ userId: emailOf.userId, name: fullName(emailOf), email: emailOf.email }}
          onClose={() => setEmailOf(null)}
        />
      )}
      {factorOf && (
        <ResetSecondFactorDialog
          key={factorOf.userId}
          amapSlug={amapSlug}
          person={{ userId: factorOf.userId, name: fullName(factorOf) }}
          onReset={() => setResetDone((done) => new Set(done).add(factorOf.userId))}
          onClose={() => setFactorOf(null)}
        />
      )}
    </>
  );
}

/** Rôles d'un membre, en clair ; « Amapien » s'il n'en a aucun. */
function RoleNames({ roles }: { roles: AmapRoleName[] }) {
  const t = useTranslations("Admin.roles");
  const th = useTranslations("Admin.household");
  return <>{roles.length === 0 ? th("noRole") : roles.map((role) => t(role)).join(", ")}</>;
}

/**
 * Rôles d'un membre (fiches #138 et #197) : une case « Administrateur », puis les producteurs
 * suivis comme référent, choisis par recherche et montrés en puces (ChipPicker, partagé avec la
 * fiche d'un producteur, #192). Une case par producteur devenait trop longue avec 25 producteurs.
 * Le rôle de référent se déduit des producteurs choisis. Rien n'est enregistré avant
 * « Enregistrer » : la fenêtre annonce d'abord les producteurs qui n'auraient plus de référent.
 */
function RolesDialog({
  amapSlug,
  householdId,
  member,
  producers,
  onClose,
}: {
  amapSlug: string;
  householdId: string;
  member: HouseholdMemberView;
  producers: RoleProducer[];
  onClose: () => void;
}) {
  const t = useTranslations("Admin.roles");
  const th = useTranslations("Admin.household");
  const showSnackbar = useSnackbar();
  const name = fullName(member);
  // Producteurs suivis à l'ouverture, par nom (la liste arrive triée par nom) ; les ajouts se
  // placent ensuite, dans l'ordre où l'admin les choisit.
  const [followedAtOpen] = useState(() =>
    producers.filter((p) => p.referentIds.includes(member.userId)).map((p) => p.amapProducerId),
  );
  const adminAtOpen = member.roles.includes("admin");
  const [admin, setAdmin] = useState(adminAtOpen);
  const [selected, setSelected] = useState<string[]>(followedAtOpen);
  // Dispense de permanences (fiche #194) : cochée d'office quand la personne reçoit un premier
  // rôle d'admin ou de référent, tant que l'admin n'y a pas touché lui-même.
  const [exempt, setExempt] = useState(member.dutyExempt);
  const [exemptTouched, setExemptTouched] = useState(false);
  const hadRole = adminAtOpen || member.roles.includes("referent");
  const proposeExempt = (hasRoleNow: boolean) => {
    if (!exemptTouched && !hadRole && hasRoleNow) setExempt(true);
  };
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // « Enregistrer » inactif tant que rien n'a changé (convention partagée, ADR 0063, #207).
  // Les producteurs passent en ensemble (`Set`) : retirer puis rajouter un producteur le place
  // en fin de liste, mais l'ordre ne compte pas, ce n'est pas une modification. Pas besoin de
  // `markSaved` : la fenêtre se ferme après un enregistrement réussi.
  const { dirty } = useUnsavedChanges({ admin, exempt, referentOf: new Set(selected) });

  const unassigned = followedAtOpen.filter((id) => !selected.includes(id));
  const orphaned = producersLeftWithoutReferent(
    unassigned,
    new Map(producers.map((p) => [p.amapProducerId, p.referentIds.length])),
  ).map((id) => producers.find((p) => p.amapProducerId === id)!.name);

  const choose = (ids: string[]) => {
    if (ids.length > selected.length) proposeExempt(true);
    setSelected(ids);
  };

  const save = async () => {
    setPending(true);
    setProblem(null);
    const result = await saveMemberRolesAction({
      amap: amapSlug,
      householdId,
      userId: member.userId,
      admin,
      referentOf: selected,
      dutyExempt: exempt,
    });
    setPending(false);
    if (result.status === "saved") {
      showSnackbar({ message: t("updated", { name }) });
      onClose();
    } else if (result.status === "last_admin") {
      setProblem(t("lastAdmin"));
    } else {
      setProblem(result.status === "forbidden" ? th("forbidden") : th("error"));
    }
  };

  const option = (
    id: string,
    label: string,
    help: string,
    value: boolean,
    onChange: (v: boolean) => void,
  ) => (
    <Box key={id} sx={{ mb: 1 }}>
      <FormControlLabel
        control={
          <Checkbox
            checked={value}
            disabled={pending}
            onChange={(e) => onChange(e.target.checked)}
            slotProps={{ input: { "aria-describedby": `${id}-help` } }}
          />
        }
        label={label}
      />
      <FormHelperText id={`${id}-help`} sx={{ mt: -0.5, ml: 4 }}>
        {help}
      </FormHelperText>
    </Box>
  );

  return (
    <Dialog open onClose={onClose} aria-labelledby="roles-title" fullWidth maxWidth="sm">
      <DialogTitle id="roles-title">{t("dialogTitle", { name })}</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>{t("dialogIntro")}</DialogContentText>
        <FormGroup>
          {option("role-admin", t("admin"), t("adminHelp"), admin, (value) => {
            if (value) proposeExempt(true);
            setAdmin(value);
          })}
        </FormGroup>
        {producers.length === 0 ? (
          <DialogContentText sx={{ mt: 1 }}>{t("noProducers")}</DialogContentText>
        ) : (
          // Marge haute : l'étiquette du champ (flottante) ne touche pas la case au-dessus.
          <Box sx={{ mt: 2 }}>
            <ChipPicker
              label={t("referentSearch")}
              helperText={t("referentHelp")}
              noOptionsText={t("referentNoMatch")}
              listLabel={t("referentChosen")}
              options={producers.map((p) => ({ id: p.amapProducerId, label: p.name }))}
              selected={selected}
              onChange={choose}
              removeLabel={(producer) => t("referentRemove", { producer })}
              addedMessage={(producer) => t("referentAdded", { producer })}
              removedMessage={(producer) => t("referentRemoved", { producer })}
            />
          </Box>
        )}
        <FormGroup sx={{ mt: 2 }}>
          {option("duty-exempt", t("dutyExempt"), t("dutyExemptHelp"), exempt, (value) => {
            setExemptTouched(true);
            setExempt(value);
          })}
        </FormGroup>
        <div role="status" aria-live="polite">
          {orphaned.length > 0 && (
            <Alert severity="warning" sx={{ mt: 1 }}>
              {orphaned.map((producer) => (
                <div key={producer}>{t("orphaned", { producer })}</div>
              ))}
            </Alert>
          )}
          {problem && (
            <Alert severity="error" sx={{ mt: 1 }}>
              {problem}
            </Alert>
          )}
        </div>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t("cancel")}</Button>
        <SaveButton variant="contained" dirty={dirty} pending={pending} onClick={() => void save()}>
          {t("save")}
        </SaveButton>
      </DialogActions>
    </Dialog>
  );
}

const MEMBER_FIELDS = ["email", "firstName", "lastName", "phone"] as const;
type MemberFields = Record<(typeof MEMBER_FIELDS)[number], string>;
const EMPTY: MemberFields = { email: "", firstName: "", lastName: "", phone: "" };

/** « Ajouter un membre » au foyer, qui reçoit aussitôt son invitation. */
function AddMemberForm({ amapSlug, householdId }: { amapSlug: string; householdId: string }) {
  const t = useTranslations("Admin.household");
  const ti = useTranslations("Admin.inviteHousehold");
  const showSnackbar = useSnackbar();
  const [state, setState] = useState<AddMemberState>({ status: "idle" });
  const [pending, setPending] = useState(false);
  const [fields, setFields] = useState<MemberFields>(EMPTY);

  const errors: FieldError[] = state.status === "invalid" ? state.errors : [];
  const fieldError = (field: string) =>
    errors.some((e) => e.field === field) ? ti(`errors.${field}` as "errors.email") : null;

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData();
    data.set("amap", amapSlug);
    data.set("householdId", householdId);
    for (const field of MEMBER_FIELDS) data.set(`members.0.${field}`, fields[field]);
    setPending(true);
    const result = await addMemberAction({ status: "idle" }, data);
    setPending(false);
    setState(result);
    if (result.status === "added") {
      showSnackbar({
        message: result.failedInvitations
          ? t("resendFailed")
          : t("memberAdded", { name: fullName(fields) }),
      });
      setFields(EMPTY);
    }
  };

  const set = (field: keyof MemberFields) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setFields((current) => ({ ...current, [field]: e.target.value }));

  const problem =
    state.status === "member_taken"
      ? ti("errors.member_taken", { email: state.email })
      : state.status === "forbidden"
        ? t("forbidden")
        : state.status === "not_found" || state.status === "archived"
          ? t("error")
          : null;

  return (
    <Box
      component="form"
      onSubmit={(e) => void submit(e)}
      noValidate
      aria-labelledby="add-member-title"
      sx={{ mt: 5, maxWidth: 720 }}
    >
      <Typography id="add-member-title" variant="h2" sx={{ mb: 2 }}>
        {t("addMemberTitle")}
      </Typography>
      <Stack spacing={2}>
        <TextField
          label={ti("email")}
          type="email"
          autoComplete="off"
          value={fields.email}
          onChange={set("email")}
          required
          error={fieldError("email") !== null}
          helperText={fieldError("email") ?? " "}
        />
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
          <TextField
            label={ti("firstName")}
            value={fields.firstName}
            onChange={set("firstName")}
            required
            fullWidth
            error={fieldError("firstName") !== null}
            helperText={fieldError("firstName") ?? " "}
          />
          <TextField
            label={ti("lastName")}
            value={fields.lastName}
            onChange={set("lastName")}
            fullWidth
            error={fieldError("lastName") !== null}
            helperText={fieldError("lastName") ?? ti("lastNameHelp")}
          />
        </Stack>
        <TextField
          label={ti("phone")}
          type="tel"
          autoComplete="off"
          value={fields.phone}
          onChange={set("phone")}
          error={fieldError("phone") !== null}
          helperText={fieldError("phone") ?? ti("phoneHelp")}
        />
        <div role="status" aria-live="polite">
          {problem && <Alert severity="error">{problem}</Alert>}
        </div>
        <Box>
          <Button type="submit" variant="contained" disabled={pending}>
            {t("addMember")}
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}

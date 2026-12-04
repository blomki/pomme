"use client";

import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";

import type { Contact } from "@/server/contacts";

import { ContactButtons } from "./ContactButtons";
import { SHAPE } from "../theme/create-theme";

/**
 * Contacts du producteur et de ses référents (story H4) : « Appeler » et « Écrire sur Signal »,
 * seulement pour un numéro au format international. Sans numéro, le nom seul.
 */
export function ProducerContacts({ contacts }: { contacts: Contact[] }) {
  const t = useTranslations("Family.contacts");
  if (contacts.length === 0) return null;
  return (
    <Paper
      variant="outlined"
      component="section"
      aria-labelledby="contacts"
      sx={{ p: 2, mt: 3, borderRadius: SHAPE.medium }}
    >
      <Typography id="contacts" variant="titleMedium" component="h2" sx={{ mb: 1 }}>
        {t("title")}
      </Typography>
      <Stack component="ul" spacing={1.5} sx={{ m: 0, p: 0, listStyle: "none" }}>
        {contacts.map((c) => (
          <Box component="li" key={`${c.role}-${c.name}`}>
            <Typography variant="bodyLarge" component="p">
              {c.name}
            </Typography>
            <Typography variant="bodySmall" component="p" color="text.secondary">
              {t(c.role)}
            </Typography>
            {c.links ? (
              <ContactButtons name={c.name} links={c.links} />
            ) : (
              <Typography variant="bodySmall" component="p" color="text.secondary">
                {t("noPhone")}
              </Typography>
            )}
          </Box>
        ))}
      </Stack>
    </Paper>
  );
}

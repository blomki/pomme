"use client";

import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import CardContent from "@mui/material/CardContent";
import MuiLink from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { formatDate } from "@/i18n/dates";
import type { PublicPage } from "@/server/pages";

import { RichTextView } from "./RichTextView";
import { SHAPE } from "../theme/create-theme";

const longDay = (date: string) => formatDate(`${date}T12:00:00Z`, "EEEE d MMMM yyyy");

/**
 * Une page du site public (story H2) : retour à la page parente pour une sous-page, titre,
 * date (sous-page), image principale, texte, puis la liste des sous-pages publiées.
 */
export function PublicPageView({ amapSlug, page }: { amapSlug: string; page: PublicPage }) {
  const t = useTranslations("PublicSite");
  const base = `/${amapSlug}`;
  return (
    <Stack component="article" spacing={3}>
      {page.parent && (
        <MuiLink component={Link} href={`${base}${page.parent.path}`}>
          {t("backTo", { title: page.parent.title })}
        </MuiLink>
      )}
      <Box>
        <Typography variant="h1">{page.title}</Typography>
        {page.parent && page.publishedOn && (
          <Typography color="text.secondary" sx={{ mt: 1 }}>
            {t("publishedOn", { date: longDay(page.publishedOn) })}
          </Typography>
        )}
      </Box>
      {page.imageUrl && (
        <Box
          component="img"
          src={page.imageUrl}
          alt={page.imageAlt}
          sx={{
            width: "100%",
            height: "auto",
            maxHeight: 420,
            objectFit: "cover",
            borderRadius: SHAPE.medium,
          }}
        />
      )}
      <RichTextView doc={page.body} />
      {page.children.length > 0 && (
        <Box component="section" aria-labelledby="sous-pages">
          <Typography id="sous-pages" variant="headlineSmall" component="h2" sx={{ mb: 2 }}>
            {t("children")}
          </Typography>
          <Stack spacing={2}>
            {page.children.map((child) => (
              <Card key={child.path} variant="outlined">
                <CardActionArea component={Link} href={`${base}${child.path}`}>
                  <CardContent>
                    <Typography variant="titleLarge" component="h3">
                      {child.title}
                    </Typography>
                    {child.publishedOn && (
                      <Typography variant="bodySmall" component="p" color="text.secondary">
                        {longDay(child.publishedOn)}
                      </Typography>
                    )}
                    {child.summary && (
                      <Typography variant="bodyMedium" component="p" sx={{ mt: 1 }}>
                        {child.summary}
                      </Typography>
                    )}
                  </CardContent>
                </CardActionArea>
              </Card>
            ))}
          </Stack>
        </Box>
      )}
    </Stack>
  );
}

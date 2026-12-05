"use client";

import ExpandLess from "@mui/icons-material/ExpandLess";
import ExpandMore from "@mui/icons-material/ExpandMore";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useId, useState } from "react";

import { formatEuros } from "@/domain/catalog";
import type { ProducerProduct } from "@/server/catalogs";

/**
 * Produits du producteur dans l'AMAP (fiche #191), en bas de sa fiche côté référent : nom avec
 * conditionnement et dernier prix, en lecture seule. Les produits retirés ou archivés sont dans
 * une liste repliée, comme dans l'éditeur du catalogue (fiche #190). Le lien mène à l'éditeur.
 */
export function ProducerProducts({
  amapSlug,
  producer,
  products,
}: {
  amapSlug: string;
  producer: { id: string; name: string };
  products: ProducerProduct[];
}) {
  const t = useTranslations("Referent.producers.products");
  const listId = useId();
  const [showOthers, setShowOthers] = useState(false);
  const offered = products.filter((p) => !p.removed);
  const others = products.filter((p) => p.removed);
  const price = (p: ProducerProduct) =>
    p.priceCents === null ? t("noPrice") : formatEuros(p.priceCents);

  return (
    <Box component="section" aria-labelledby="products-title">
      <Typography id="products-title" variant="titleLarge" component="h2" sx={{ mb: 1 }}>
        {t("title", { name: producer.name })}
      </Typography>
      <Typography variant="bodyMedium" sx={{ color: "text.secondary", mb: 2 }}>
        {t("intro")}
      </Typography>
      {offered.length === 0 ? (
        <Typography sx={{ mb: 2 }}>{t("empty")}</Typography>
      ) : (
        <TableContainer component={Paper} variant="outlined" sx={{ mb: 2 }}>
          <Table size="small" aria-labelledby="products-title">
            <TableHead>
              <TableRow>
                <TableCell scope="col">{t("product")}</TableCell>
                <TableCell scope="col" align="right">
                  {t("price")}
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {offered.map((p) => (
                <TableRow key={p.productId}>
                  <TableCell component="th" scope="row" sx={{ fontWeight: "inherit" }}>
                    {p.name}
                  </TableCell>
                  <TableCell
                    align="right"
                    sx={{
                      whiteSpace: "nowrap",
                      color: p.priceCents === null ? "text.secondary" : undefined,
                    }}
                  >
                    {price(p)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {others.length > 0 && (
        <Box sx={{ mb: 2 }}>
          <Button
            onClick={() => setShowOthers((open) => !open)}
            aria-expanded={showOthers}
            aria-controls={listId}
            endIcon={showOthers ? <ExpandLess /> : <ExpandMore />}
          >
            {t("others", { count: others.length })}
          </Button>
          <Box component="ul" id={listId} hidden={!showOthers} sx={{ m: 0, mt: 1, pl: 3 }}>
            {others.map((p) => (
              <li key={p.productId}>
                <Typography component="span">{p.name}</Typography>
                <Typography component="span" sx={{ color: "text.secondary" }}>
                  {" · "}
                  {p.archived ? t("archived") : t("removed")}
                </Typography>
              </li>
            ))}
          </Box>
        </Box>
      )}

      <Button
        variant="outlined"
        component={Link}
        nativeButton={false}
        href={`/${amapSlug}/referent/catalogue?producteur=${producer.id}`}
      >
        {t("catalogue")}
      </Button>
    </Box>
  );
}

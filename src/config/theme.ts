export const brandColors = {
  primary: "#8FC9F4",
  primaryHover: "#66B3ED",
  lightBlue: "#EAF5FF",
  white: "#FFFFFF",
  background: "#F7FAFD",
  textPrimary: "#172B40",
  textSecondary: "#718096",
  border: "#E5EDF5",
  success: "#16865B",
  sale: "#E65C5C",
} as const;

export const typographyTokens = {
  fontFamily: "Inter",
  scale: {
    display: "dd-text-display",
    pageHeading: "dd-text-page-heading",
    sectionHeading: "dd-text-section-heading",
    productTitle: "dd-text-product-title",
    body: "dd-text-body",
    caption: "dd-text-caption",
    price: "dd-text-price",
  },
} as const;

export const spacingTokens = {
  sectionGap: "var(--space-section)",
  gridGap: "var(--space-grid-gap)",
  cardPadding: "var(--space-card-pad)",
  containerMaxWidth: "var(--space-container-max)",
} as const;

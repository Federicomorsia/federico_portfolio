import { FC } from "react";
import { PrismicRichText } from "@prismicio/react";
import { createClient } from "@/prismicio";
import { FooterSlice } from "../../prismicio-types";
import { PrismicNextLink } from "@prismicio/next";

const Footer: FC = async () => {
  const client = createClient();

  try {
    const home = await client.getByUID("page", "home");
    const footerSlice = home.data.slices.find(
      (slice) => slice.slice_type === "footer",
    ) as FooterSlice | undefined;

    if (!footerSlice) {
      return null;
    }

    return (
      <footer
        className="mt-auto border-t border-gray-200 py-4"
        style={{ mixBlendMode: "difference" }}
      >
        <PrismicRichText
          field={footerSlice.primary?.FooterText}
          components={{
            paragraph: ({ children }) => (
              <p className="text-small text-primary">{children}</p>
            ),
            hyperlink: ({ node, children }) => (
              <PrismicNextLink
                field={node.data}
                className="text-primary underline underline-offset-2 hover:text-accent"
              >
                {children}
              </PrismicNextLink>
            ),
          }}
        />
      </footer>
    );
  } catch (error) {
    console.error("Error loading footer:", error);
    return null;
  }
};

export default Footer;

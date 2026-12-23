import { ProductView, productMetadata } from "@/components/shop/product-page";
type P = { params: Promise<{ slug: string }> };
export const generateMetadata = async ({ params }: P) => productMetadata((await params).slug, "single");
export default async function Page({ params }: P) { return <ProductView slug={(await params).slug} kind="single" />; }

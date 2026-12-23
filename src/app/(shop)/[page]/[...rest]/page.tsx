import { notFound } from "next/navigation";
/** Any deeper unknown address gets the shop's own 404 page. */
export default function Unknown() { notFound(); }

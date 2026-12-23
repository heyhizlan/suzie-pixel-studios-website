-- Starting content every environment needs. Products are never seeded here.
insert into public.categories (slug, name, short_name, description, sticker, position) values
  ('teacher-appreciation', 'Teacher appreciation', 'Teacher gifts', 'Signs, gift tags and questionnaires that help a whole school say thank you.', 'apple', 10),
  ('classroom-resources', 'Classroom resources', 'Classroom', 'Worksheets, posters and first-week printables for preschool through elementary.', 'pencil', 20),
  ('daily-routines', 'Daily routines', 'Daily routines', 'Picture charts that make mornings, bedtimes and big feelings easier to follow.', 'clock', 30),
  ('celebrations', 'Celebrations', 'Celebrations', 'Flyers, certificates and crafts for the days worth making a fuss about.', 'popper', 40),
  ('pta-pto', 'PTA & PTO', 'PTA & PTO', 'Membership flyers, sign-up sheets and event templates for busy parent groups.', 'books', 50),
  ('planners-calendars', 'Planners & calendars', 'Planners', 'Undated planners and printable calendars for home and classroom.', 'planner', 60),
  ('childcare', 'Childcare', 'Childcare', 'Daily reports, enrollment forms and paperwork for daycare and home childcare.', 'bear', 70);
insert into public.categories (parent_id, slug, name, description, sticker, position)
select p.id, c.slug, c.name, c.description, c.sticker, c.position from (values
  ('teacher-appreciation', 'food-signs', 'Food signs', 'Table signs for coffee carts, donut mornings and staff lunches.', 'cupcake', 10),
  ('teacher-appreciation', 'gift-printables', 'Gift printables', 'Tags and cards to finish a small gift.', 'gift', 20),
  ('teacher-appreciation', 'questionnaires', 'Questionnaires', 'Favorite-things forms, so gifts land well.', 'worksheet', 30),
  ('classroom-resources', 'worksheets', 'Worksheets', 'Tracing, counting and early literacy practice.', 'worksheet', 10),
  ('classroom-resources', 'school-year-worksheets', 'School year worksheets', 'Memory books and end-of-year keepsakes.', 'books', 20),
  ('classroom-resources', 'first-day-of-school-signs', 'First day of school signs', 'Photo signs for the big day.', 'pencil', 30),
  ('classroom-resources', 'all-about-me-family', 'All about me & family', 'Getting-to-know-you pages and family trees.', 'heart', 40),
  ('daily-routines', 'routine-social-skills', 'Routine & social skills', 'Visual schedules and feelings check-ins.', 'clock', 10),
  ('celebrations', 'event-flyers', 'Event flyers', 'Editable flyers for school events.', 'popper', 10),
  ('celebrations', 'certificates', 'Certificates', 'Awards and graduation certificates.', 'certificate', 20),
  ('celebrations', 'craft-printables', 'Craft printables', 'Color, cut and make.', 'sun', 30),
  ('celebrations', 'letters', 'Letters', 'Little letters from someone magical.', 'envelope', 40),
  ('planners-calendars', 'planners', 'Planners', 'Weekly planners for teachers and families.', 'planner', 10),
  ('planners-calendars', 'calendars', 'Calendars', 'Monthly calendars, ready to print.', 'calendar', 20),
  ('childcare', 'childcare-documents', 'Childcare documents', 'Reports, forms and logs.', 'bear', 10)
) as c (parent, slug, name, description, sticker, position) join public.categories p on p.slug = c.parent;
insert into public.categories (slug, name, description, sticker, position) values ('other', 'Other', 'Useful things that do not fit a neat label.', 'sun', 90);

insert into public.homepage_sections (key, position, content) values
  ('hero', 10, '{"headline":"Little printables. Big everyday wins.","underline":"everyday","body":"Thoughtfully designed printables for classrooms, celebrations and everyday routines.","note":"print me!","ctaLabel":"Explore printables","ctaHref":"/shop","secondaryLabel":"Shop bundles","secondaryHref":"/bundles","sheets":[],"stickers":["sun","pencil"]}'),
  ('categories', 20, '{"slugs":["teacher-appreciation","classroom-resources","daily-routines","celebrations","pta-pto","planners-calendars"]}'),
  ('fresh', 30, '{"heading":"Fresh off the printer","count":8}'),
  ('collections', 40, '{"heading":"Made for real moments","slugs":[]}'),
  ('favorites', 50, '{"heading":"Studio favorites","source":"featured"}'),
  ('bundle', 60, '{"heading":"More printables. More possibilities.","body":"Everything for the occasion in one download, for less than buying each one.","slug":""}'),
  ('how', 70, '{"heading":"From cart to classroom wall"}'),
  ('freebies', 80, '{"heading":"A little something, on us.","body":"Explore our collection of free printables and find something useful for your next activity.","ctaLabel":"Explore freebies"}'),
  ('reviews', 90, '{"heading":"Notes from teachers and parents"}');

insert into public.site_settings (key, value) values
  ('store', '{"name":"Suzie Pixel Studio","tagline":"Independent printables for classrooms, celebrations and everyday routines.","currency":"USD","locale":"en-US","timezone":"Asia/Kuala_Lumpur","supportEmail":"","pinterest":"","instagram":"","facebook":""}'),
  ('downloads', '{"perHour":40,"perFilePerDay":15}'),
  ('seo', '{"title":"Suzie Pixel Studio: printables for teachers and parents","description":"Printable classroom resources, teacher appreciation signs, routine charts and event templates. Download instantly and print at home or school."}');

insert into public.content_pages (slug, title, excerpt, needs_review, body) values
('about', 'About the studio', 'One small studio making printables that earn their spot on the wall.', false, $md$Suzie Pixel Studio is an independent design studio. We make printables for the people who keep classrooms, homes and school events running.

## What we care about

- **Pages that work.** Room to write, type you can read from across the room, and ink used where it matters.
- **Nothing extra to figure out.** Buy it, download it, print it.
- **Design that treats kids and grown-ups with respect.** Cheerful, never chaotic.

Everything in the shop is a digital download. No parcels, no waiting.$md$),
('faq', 'Questions, answered', 'Downloads, printing, editing and refunds.', false, $md$## Will something be mailed to me?

No. Everything here is a digital product. No physical item will be shipped.

## Where do I find my files?

Sign in and open **My downloads**. Every printable you have bought or claimed stays there, so you can print it again next year.

## What do I need to print?

A home printer, or any print shop. Files are PDFs unless the product page says otherwise. US Letter is the standard size, and many products include A4.

## How do editable templates work?

Editable products come with a PDF that links to a template in Canva. A free Canva account is enough. The product page always says whether something can be edited.

## Can I print for my whole class?

Yes. The standard license covers one teacher or one family, including printing for your own students. See the [licensing page](/licensing) for school-wide use.

## A file will not open. What now?

Try downloading it once more on a computer. If it still misbehaves, [send us a note](/contact) with your order number.$md$),
('licensing', 'Licensing', 'What you can do with a printable after you buy it.', true, $md$> **Draft for review.** This page needs to be checked by the business owner and a legal adviser before launch.

## Personal and classroom license

Included with every product. You may print as many copies as you need for your own home, or for the students you teach.

## School-wide license

Available on selected products. It extends printing to every teacher and classroom at one school or childcare center.

## Please do not

- Share, resell or upload the files, whether edited or not.
- Use the designs on products for sale.
- Pass on the link to an editable template.$md$),
('refunds', 'Refund policy', 'How refunds work for digital downloads.', true, $md$> **Draft for review.** This page needs to be checked by the business owner and a legal adviser before launch.

Digital files cannot be returned once downloaded, so please read the product details before you buy.

## When we can help

- A file is damaged or missing, and we cannot fix it.
- You bought the same product twice by accident.
- The product is materially different from its description.

[Contact us](/contact) with your order number. When a refund is issued, access to the refunded product ends.

Nothing here limits rights you have under the consumer law of your country.$md$),
('privacy', 'Privacy policy', 'What we collect, why, and how to have it removed.', true, $md$> **Draft for review.** This page needs to be checked by the business owner and a legal adviser before launch.

## What we collect

- Your name and email address, to run your account and deliver downloads.
- Your order history and download activity.
- Marketing consent, only if you give it.

Card details go directly to our payment provider, Stripe. We never see or store them.

## Analytics

We count page and cart activity without cookies. Optional analytics tools only run after you accept them.

## Your choices

You can unsubscribe from emails at any time, and request deletion of your account from **Account settings**.$md$),
('terms', 'Terms and conditions', 'The terms that apply when you use this shop.', true, $md$> **Draft for review.** This page needs to be checked by the business owner and a legal adviser before launch.

## Digital products

You are buying a license to use a digital file. No physical item will be shipped.

## Your account

An account keeps your downloads available. Please keep your sign-in email secure.

## Prices

Prices are shown in the store currency. Any applicable tax is shown at checkout.

## Use of the files

Your license is described on the [licensing page](/licensing).$md$);

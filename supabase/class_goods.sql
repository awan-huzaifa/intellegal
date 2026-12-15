-- Goods (class headings) for each class 1-45, from GsEnai.docx.
-- Used to fill the Goods box when a class is entered on the trademark form.
-- Safe to run more than once: re-running updates the text from this file.

create table if not exists public.class_goods (
  class      smallint primary key,
  goods      text not null,
  updated_at timestamptz not null default now()
);

alter table public.class_goods enable row level security;

drop policy if exists "Authenticated users can read class goods" on public.class_goods;
create policy "Authenticated users can read class goods"
  on public.class_goods for select to authenticated using (true);

insert into public.class_goods (class, goods) values
  (1, 'Chemicals used in industry, science and photography, as well as in agriculture, horticulture and forestry; Unprocessed artificial resins, unprocessed plastics; Manures; Fire extinguishing compositions; Tempering and soldering preparations; Chemical substances for preserving foodstuffs; Tanning substances; Adhesives used in industry'),
  (2, 'Paints, varnishes, lacquers; Preservatives against rust and against deterioration of wood; Colorants; Mordants; Raw natural resins; Metals in foil and powder form for painters, decorators, printers and artists'),
  (3, 'Bleaching preparations and other substances for laundry use; Cleaning, polishing, scouring and abrasive preparations; Soaps; Perfumery, essential oils, cosmetics, hair lotions; Dentifrices'),
  (4, 'Industrial oils and greases; Lubricants; Dust absorbing, wetting and binding compositions; Fuels (including motor spirit) and illuminants; Candles and wicks for lighting'),
  (5, 'Pharmaceutical and veterinary preparations; Sanitary preparations for medical purposes; Dietetic food and substances adapted for medical or veterinary use, food for babies; Dietary supplements for humans and animals; Plasters, materials for dressings; Material for stopping teeth, dental wax; Disinfectants; Preparations for destroying vermin; Fungicides, herbicides'),
  (6, 'Common metals and their alloys; Metal building materials; Transportable buildings of metal; Materials of metal for railway tracks; Non-electric cables and wires of common metal; Ironmongery, small items of metal hardware; Pipes and tubes of metal; Safes; Goods of common metal not included in other classes; Ores'),
  (7, 'Machines and machine tools; Motors and engines (except for land vehicles); Machine coupling and transmission components (except for land vehicles); Agricultural implements other than hand-operated; Incubators for eggs; Automatic vending machines'),
  (8, 'Hand tools and implements (hand-operated); Cutlery; Side arms; Razors'),
  (9, 'Scientific, nautical, surveying, photographic, cinematographic, optical, weighing, measuring, signalling, checking (supervision), life-saving and teaching apparatus and instruments; Apparatus and instruments for conducting, switching, transforming, accumulating, regulating or controlling electricity; Apparatus for recording, transmission or reproduction of sound or images; Magnetic data carriers, recording discs; Compact discs, DVDs and other digital recording media; Mechanisms for coin-operated apparatus; Cash registers, calculating machines, data processing equipment, computers; Computer software; Fire-extinguishing apparatus'),
  (10, 'Surgical, medical, dental and veterinary apparatus and instruments, artificial limbs, eyes and teeth; Orthopedic articles; Suture materials'),
  (11, 'Apparatus for lighting, heating, steam generating, cooking, refrigerating, drying, ventilating, water supply and sanitary purposes'),
  (12, 'Vehicles; Apparatus for locomotion by land, air or water'),
  (13, 'Firearms; Ammunition and projectiles; Explosives; Fireworks'),
  (14, 'Precious metals and their alloys and goods in precious metals or coated therewith, not included in other classes; Jewellery, precious stones; Horological and chronometric instruments'),
  (15, 'Musical instruments'),
  (16, 'Paper, cardboard and goods made from these materials, not included in other classes; Printed matter; Bookbinding material; Photographs; Stationery; Adhesives for stationery or household purposes; Artists'' materials; Paint brushes; Typewriters and office requisites (except furniture); Instructional and teaching material (except apparatus); Plastic materials for packaging (not included in other classes); Printers'' type; Printing blocks'),
  (17, 'Rubber, gutta-percha, gum, asbestos, mica and goods made from these materials and not included in other classes; Plastics in extruded form for use in manufacture; Packing, stopping and insulating materials; Flexible pipes, not of metal'),
  (18, 'Leather and imitations of leather, and goods made of these materials and not included in other classes; Animal skins, hides; Trunks and travelling bags; Umbrellas and parasols; Walking sticks; Whips, harness and saddlery'),
  (19, 'Building materials (non-metallic); Non-metallic rigid pipes for building; Asphalt, pitch and bitumen; Non-metallic transportable buildings; Monuments, not of metal'),
  (20, 'Furniture, mirrors, picture frames; Goods (not included in other classes) of wood, cork, reed, cane, wicker, horn, bone, ivory, whalebone, shell, amber, mother-of-pearl, meerschaum and substitutes for all these materials, or of plastics'),
  (21, 'Household or kitchen utensils and containers; Combs and sponges; Brushes (except paint brushes); Brush-making materials; Articles for cleaning purposes; Steelwool; Unworked or semi-worked glass (except glass used in building); Glassware, porcelain and earthenware not included in other classes'),
  (22, 'Ropes, string, nets, tents, awnings, tarpaulins, sails, sacks and bags (not included in other classes); Padding and stuffing materials (except of rubber or plastics); Raw fibrous textile materials'),
  (23, 'Yarns and threads, for textile use'),
  (24, 'Textiles and textile goods, not included in other classes; Bed covers; Table covers'),
  (25, 'Clothing, footwear, headgear'),
  (26, 'Lace and embroidery, ribbons and braid; Buttons, hooks and eyes, pins and needles; Artificial flowers'),
  (27, 'Carpets, rugs, mats and matting, linoleum and other materials for covering existing floors; Wall hangings (non-textile)'),
  (28, 'Games and playthings; Gymnastic and sporting articles not included in other classes; Decorations for Christmas trees'),
  (29, 'Meat, fish, poultry and game; Meat extracts; Preserved, frozen, dried and cooked fruits and vegetables; Jellies, jams, compotes; Eggs; Milk and milk products; Edible oils and fats'),
  (30, 'Coffee, tea, cocoa and artificial coffee; Rice; Tapioca and sago; Flour and preparations made from cereals; Bread, pastry and confectionery; Ices; Sugar, honey, treacle; Yeast, baking-powder; Salt; Mustard; Vinegar, sauces (condiments); Spices; Ice'),
  (31, 'Grains and agricultural, horticultural and forestry products not included in other classes; Live animals; Fresh fruits and vegetables; Seeds; Natural plants and flowers; Foodstuffs for animals; Malt'),
  (32, 'Beers; Mineral and aerated waters and other non-alcoholic beverages; Fruit beverages and fruit juices; Syrups and other preparations for making beverages'),
  (33, 'Alcoholic beverages (except beers)'),
  (34, 'Tobacco; Smokers'' articles; Matches'),
  (35, 'Advertising; Business management; Business administration; Office functions'),
  (36, 'Insurance; Financial affairs; Monetary affairs; Real estate affairs'),
  (37, 'Building construction; Repair; Installation services'),
  (38, 'Telecommunications'),
  (39, 'Transport; Packaging and storage of goods; Travel arrangement'),
  (40, 'Treatment of materials'),
  (41, 'Education; Providing of training; Entertainment; Sporting and cultural activities'),
  (42, 'Scientific and technological services and research and design relating thereto; Industrial analysis and research services; Design and development of computer hardware and software'),
  (43, 'Services for providing food and drink; Temporary accommodation'),
  (44, 'Medical services; Veterinary services; Hygienic and beauty care for human beings or animals; Agriculture, horticulture and forestry services'),
  (45, 'Legal services; Security services for the protection of property and individuals; Personal and social services rendered by others to meet the needs of individuals')
on conflict (class) do update set goods = excluded.goods, updated_at = now();

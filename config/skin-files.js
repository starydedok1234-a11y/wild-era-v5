export const uploadedSkins = [
  ['rif_ak47','Carbon Syndicate','assets/skins/ak47/Carbon Syndicate.jpg'],['rif_ak47','Great Times','assets/skins/ak47/Great Times.jpg'],['rif_ak47','Puppy Time','assets/skins/ak47/Puppy Time.jpg'],['rif_ak47','Toxic Waste','assets/skins/ak47/Toxic Waste.jpg'],
  ['snip_awp','Digital Camo Frost','assets/skins/awp/Digital Camo Frost.jpg'],['snip_awp','Great Times','assets/skins/awp/Great Times.jpg'],['snip_awp','Stellar Nebula','assets/skins/awp/Stellar Nebula.jpg'],['snip_awp','Urban Concrete','assets/skins/awp/Urban Concrete.jpg'],
  ['pist_deagle','Blackout Carbon','assets/skins/deagle/Blackout Carbon.jpg'],['pist_deagle','Brushed Steel','assets/skins/deagle/Brushed Steel.jpg'],['pist_deagle','Great Times','assets/skins/deagle/Great Times.jpg'],['pist_deagle','Red Rage','assets/skins/deagle/Red Rage.jpg'],
  ['pist_glock18','Flame God','assets/skins/glock18/Flame God.jpg'],['pist_glock18','Great Times','assets/skins/glock18/Great Times.jpg'],['pist_glock18','Neon Grid','assets/skins/glock18/Neon Grid.jpg'],['pist_glock18','Ocean Mesh','assets/skins/glock18/Ocean Mesh.jpg'],
  ['rif_m4a1_silencer','Fire Rate','assets/skins/m4a1/Fire Rate.jpg'],['rif_m4a1_silencer','Great Times','assets/skins/m4a1/Great Times.jpg'],['rif_m4a1_silencer','Military Spec','assets/skins/m4a1/Military Spec.jpg'],['rif_m4a1_silencer','Neon Hazard','assets/skins/m4a1/Neon Hazard.jpg']
  ,['rif_galilar','Desert Dust','assets/skins/galil/Desert Dust.jpg'],['rif_galilar','Great Times','assets/skins/galil/Great Times.jpg'],['rif_galilar','Matrix Circuit','assets/skins/galil/Matrix Circuit.jpg'],['rif_galilar','Urban Warfare','assets/skins/galil/Urban Warfare.jpg'],
  ['smg_mp7','Asphalt Spec','assets/skins/mp7/Asphalt Spec.jpg'],['smg_mp7','Digital Desert','assets/skins/mp7/Digital Desert.jpg'],['smg_mp7','Hexagon Grid','assets/skins/mp7/Hexagon Grid.jpg'],['smg_mp7','Tactical Grid','assets/skins/mp7/Tactical Grid.jpg'],
  ['rif_m4a4','Carbon Alloy','assets/skins/m4a4/Carbon Alloy.jpg'],['rif_m4a4','Cyber Oni','assets/skins/m4a4/Cyber Oni.jpg'],['rif_m4a4','Night Riot','assets/skins/m4a4/Night Riot.jpg'],['rif_m4a4','Redline Carbon','assets/skins/m4a4/Redline Carbon.jpg'],
  ['smg_mac10','Graffiti Street','assets/skins/mac10/Graffiti Street.jpg'],['smg_mac10','Industrial Rust','assets/skins/mac10/Industrial Rust.jpg'],['smg_mac10','Underground Pop!','assets/skins/mac10/Underground Pop!.jpg']
,
  // knife finishes — cheapest first, Great Times is the most expensive
  ['melee_knife','Digital Desert','assets/skins/mp7/Digital Desert.jpg'],
  ['melee_knife','Digital Camo Frost','assets/skins/awp/Digital Camo Frost.jpg'],
  ['melee_knife','Industrial Rust','assets/skins/mac10/Industrial Rust.jpg'],
  ['melee_knife','Redline Carbon','assets/skins/m4a4/Redline Carbon.jpg'],
  ['melee_knife','Matrix Circuit','assets/skins/galil/Matrix Circuit.jpg'],
  ['melee_knife','Stellar Nebula','assets/skins/awp/Stellar Nebula.jpg'],
  ['melee_knife','Neon Hazard','assets/skins/m4a1/Neon Hazard.jpg'],
  ['melee_knife','Great Times','assets/skins/m4a1/Great Times.jpg']
].map(([weapon,name,url],i)=>({id:`skin-${i}`,weapon,name,url}));

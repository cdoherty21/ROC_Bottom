// docs/STORY_BIBLE.md is the sole narrative authority.
// Retained mechanics/staging definitions, not a second screenplay. Stable actor IDs and checkpoint shapes remain.
import {STORY_SITES as SITES} from "./story_sites.js?v=5abae64f22";
export {SITES as STORY_SITES};
export const ACTS=Object.freeze([
  {
    "id": 1,
    "title": "Scrap Iron & Suburban Concrete",
    "first": 1,
    "last": 6
  },
  {
    "id": 2,
    "title": "The Southern Corridor",
    "first": 7,
    "last": 11
  },
  {
    "id": 3,
    "title": "Turf War & Hostile Takeovers",
    "first": 12,
    "last": 16
  },
  {
    "id": 4,
    "title": "The Buffalo Incursion",
    "first": 17,
    "last": 21
  },
  {
    "id": 5,
    "title": "ROC Bottom",
    "first": 22,
    "last": 25
  }
]);
export const CAST={
  nico:{"name":"Anthony \"DiLeo\" DiLeo","role":"Connor’s business partner; married to Lex","look":3,"contact":true},
  lena:{"name":"Lauren","role":"Connor’s partner","look":15,"contact":true},
  rae:{"name":"Lex","role":"Connor’s sister; married to DiLeo","look":19,"contact":true},
  wes:{"name":"Wilkie","role":"Roommate; casino floor manager","look":8,"contact":true},
  broker:{"name":"Pete the Gambler","role":"Real estate contact","look":12,"contact":true},
  mick:{"name":"Mario the Greek","role":"Vehicle dealer","look":30,"contact":true},
  jules:{"name":"Christian the Guido","role":"Salesperson","look":38,"contact":true},
  hank:{"name":"Greg the Plower","role":"Snowplow operator","look":48,"contact":true},
  zeke:{"name":"Zach (Miami)","role":"Florida contact","look":24,"contact":true},
  cal:{"name":"Jimmy","role":"Orlando HVAC foreman","look":56,"contact":true},
  noa:{"name":"Nina","role":"Jimmy’s partner","look":61,"contact":true},
  brick:{"name":"Ryan \"Headlocker\" Haigh","role":"Longtime friend; freight worker","look":72,"contact":true},
  brass:{"name":"The Buffalo Brass","role":"Fictional story faction","look":64},
  rival:{"name":"The Waste Ninjas","role":"Fictional rival company","look":28},
  customer:{"name":"Customer / Dispatcher","role":"Unnamed staging role","look":5}
};
export const CANONICAL_ROSTER=Object.freeze(["Connor","Anthony \"DiLeo\" DiLeo","Lauren","Lex","Wilkie","Pete the Gambler","Mario the Greek","Christian the Guido","Greg the Plower","Zach (Miami)","Jimmy","Nina","Ryan \"Headlocker\" Haigh","Sammy","Lola","Declan Callahan"]);
export const CAMPAIGN=Object.freeze([
  {
    id:1,title:"Morning Shift & Commercial Freight",act:1,contact:"nico",region:"Fairport → Pittsford → scrap yard",summary:"The Story Bible mission is not yet implemented.",reward:280,staging:false,
    steps:[
      {"type":"talk","site":"dispatch","actor":"nico","text":"Meet Anthony \"DiLeo\" DiLeo at the staging point","lines":[]},
      {"type":"vehicle","site":"dispatch","kind":"pickup","text":"Collect the blue work pickup"},
      {"type":"drive","site":"estate","text":"Drive to the estate staging area","limit":0,"minHealth":0},
      {"type":"work","site":"estate","prop":"scrap","count":3,"text":"Load three pieces of renovation scrap","actor":"nico"},
      {"type":"drive","site":"scrap","text":"Deliver the load to the scrap-yard staging area","limit":0,"minHealth":45},
      {"type":"work","site":"scrap","prop":"scrap","count":3,"text":"Unload the scrap","actor":"nico"},
      {"type":"choice","site":"scrap","actor":"rival","text":"Test the conversation choice at the staging point","lines":[],"choices":["Continue staging","Alternate staging response"]}
    ]
  },
  {
    id:2,title:"After Hours: Garbage Gladiators",act:1,contact:"nico",region:"North Street → Greece",summary:"The Story Bible mission is not yet implemented.",reward:340,staging:false,
    steps:[
      {"type":"talk","site":"north","actor":"customer","text":"Meet Customer / Dispatcher at the staging point","lines":[]},
      {"type":"vehicle","site":"north","kind":"van","text":"Collect the white equipment hauler (prototype van)"},
      {"type":"work","site":"north","prop":"equipment","count":2,"text":"Load the compressor and fryer crates","actor":"customer"},
      {"type":"drive","site":"diner","text":"Transport the equipment to the diner staging point","limit":0,"minHealth":60},
      {"type":"call","site":"diner","text":"Check message from Zach (Miami) (staging)","actor":"zeke","lines":[]},
      {"type":"work","site":"diner","prop":"equipment","count":2,"text":"Unload the commercial equipment","actor":"customer"},
      {"type":"talk","site":"diner","actor":"customer","text":"Meet Customer / Dispatcher at the staging point","lines":[]}
    ]
  },
  {
    id:3,title:"The Irondequoit Estate",act:1,contact:"broker",region:"Irondequoit",summary:"Isolated staging preview of mapped gameplay mechanics. The Story Bible scene, dialogue and final locations are not yet implemented.",reward:200,staging:true,
    steps:[
      {"type":"talk","site":"estate2","actor":"broker","text":"Meet Pete the Gambler at the staging point","lines":[]},
      {"type":"work","site":"estate2","prop":"scrap","count":3,"text":"Clear the estate’s heavy junk","actor":"nico"},
      {"type":"work","site":"estate2","prop":"ledger","count":1,"text":"Recover the sealed story evidence","actor":"nico"},
      {"type":"talk","site":"estate2","actor":"nico","text":"Meet Anthony \"DiLeo\" DiLeo at the staging point","lines":[]},
      {"type":"drive","site":"dispatch","text":"Return to the operations staging area","limit":0,"minHealth":0}
    ]
  },
  {
    id:4,title:"The Front Yard Dealership",act:1,contact:"mick",region:"Webster",summary:"Isolated staging preview of mapped gameplay mechanics. The Story Bible scene, dialogue and final locations are not yet implemented.",reward:0,staging:true,
    steps:[
      {"type":"drive","site":"yard","text":"Travel to the vehicle-yard staging area","limit":0,"minHealth":0},
      {"type":"talk","site":"yard","actor":"mick","text":"Meet Mario the Greek at the staging point","lines":[]},
      {"type":"work","site":"yard","prop":"documents","count":1,"text":"Inspect the fictional vehicle paperwork"},
      {"type":"talk","site":"yard","actor":"brick","text":"Meet Ryan \"Headlocker\" Haigh at the staging point","lines":[]},
      {"type":"drive","site":"dispatch","text":"Return to base with the crew","limit":0,"minHealth":0}
    ]
  },
  {
    id:5,title:"Veneers & Floor Plans",act:1,contact:"jules",region:"Mendon and Pittsford",summary:"Isolated staging preview of mapped gameplay mechanics. The Story Bible scene, dialogue and final locations are not yet implemented.",reward:0,staging:true,
    steps:[
      {"type":"talk","site":"suburb","actor":"jules","text":"Meet Christian the Guido at the staging point","lines":[]},
      {"type":"vehicle","site":"suburb","kind":"sedan","text":"Collect the daily sedan"},
      {"type":"drive","site":"estate","text":"Take Christian the Guido to the next public staging point","limit":0,"minHealth":0},
      {"type":"choice","site":"estate","actor":"jules","text":"Test the conversation choice at the staging point","lines":[],"choices":["Continue staging","Alternate staging response"]},
      {"type":"drive","site":"safe","text":"Drive to a quiet public meeting point","limit":0,"minHealth":55}
    ]
  },
  {
    id:6,title:"Dinner at Joey's",act:1,contact:"lena",region:"Penfield",summary:"Isolated staging preview of mapped gameplay mechanics. The Story Bible scene, dialogue and final locations are not yet implemented.",reward:0,staging:true,
    steps:[
      {"type":"drive","site":"dinner","text":"Arrive at the fictional pasta-house staging point","limit":0,"minHealth":0},
      {"type":"talk","site":"dinner","actor":"lena","text":"Meet Lauren at the staging point","lines":[]},
      {"type":"talk","site":"dinner","actor":"rae","text":"Meet Lex at the staging point","lines":[]},
      {"type":"call","site":"dinner","text":"Check message from Anthony \"DiLeo\" DiLeo (staging)","actor":"nico","lines":[]}
    ]
  },
  {
    id:7,title:"Interstate Logistics",act:2,contact:"zeke",region:"Florida → Rochester",summary:"Isolated staging preview of mapped gameplay mechanics. The Story Bible scene, dialogue and final locations are not yet implemented.",reward:0,staging:true,
    steps:[
      {"type":"call","site":"dispatch","text":"Check message from Zach (Miami) (staging)","actor":"zeke","lines":[]},
      {"type":"talk","site":"north","actor":"nico","text":"Meet Anthony \"DiLeo\" DiLeo at the staging point","lines":[]},
      {"type":"vehicle","site":"north","kind":"van","text":"Collect the work hauler"},
      {"type":"drive","site":"terminal","text":"Drive to the fictional freight handoff","limit":0,"minHealth":0},
      {"type":"talk","site":"terminal","actor":"brick","text":"Meet Ryan \"Headlocker\" Haigh at the staging point","lines":[]}
    ]
  },
  {
    id:8,title:"Orlando Rendezvous",act:2,contact:"cal",region:"Orlando (remote) → Rochester",summary:"Isolated staging preview of mapped gameplay mechanics. The Story Bible scene, dialogue and final locations are not yet implemented.",reward:0,staging:true,
    steps:[
      {"type":"call","site":"dispatch","text":"Check message from Jimmy (staging)","actor":"cal","lines":[]},
      {"type":"drive","site":"terminal","text":"Meet the arrivals at the freight staging area","limit":0,"minHealth":0},
      {"type":"talk","site":"terminal","actor":"noa","text":"Meet Nina at the staging point","lines":[]},
      {"type":"drive","site":"safe","text":"Escort the visitors to the staging point","limit":0,"minHealth":0}
    ]
  },
  {
    id:9,title:"Terminal Velocity",act:2,contact:"brick",region:"Regional freight terminal",summary:"The Story Bible mission is not yet implemented.",reward:0,staging:false,
    steps:[
      {"type":"drive","site":"terminal","text":"Arrive outside the fictional terminal","limit":0,"minHealth":0},
      {"type":"talk","site":"terminal","actor":"brick","text":"Meet Ryan \"Headlocker\" Haigh at the staging point","lines":[]},
      {"type":"work","site":"terminal","prop":"documents","count":2,"text":"Collect the story documents","actor":"brick"},
      {"type":"drive","site":"dispatch","text":"Return to the crew with the documents","limit":0,"minHealth":50}
    ]
  },
  {
    id:10,title:"The Winter Incline",act:2,contact:"hank",region:"Regional winter route",summary:"Isolated staging preview of mapped gameplay mechanics. The Story Bible scene, dialogue and final locations are not yet implemented.",reward:0,staging:true,
    steps:[
      {"type":"talk","site":"winter","actor":"hank","text":"Meet Greg the Plower at the staging point","lines":[]},
      {"type":"vehicle","site":"winter","kind":"plow","text":"Collect the work plow"},
      {"type":"drive","site":"north","text":"Navigate to North Street through the winter route","limit":270,"minHealth":50},
      {"type":"drive","site":"terminal","text":"Reach the next freight checkpoint","limit":300,"minHealth":45},
      {"type":"talk","site":"terminal","actor":"hank","text":"Meet Greg the Plower at the staging point","lines":[]}
    ]
  },
  {
    id:11,title:"Hollow Stainless",act:2,contact:"nico",region:"North Street",summary:"The Story Bible mission is not yet implemented.",reward:0,staging:false,
    steps:[
      {"type":"drive","site":"north","text":"Return to the depot","limit":0,"minHealth":0},
      {"type":"work","site":"north","prop":"equipment","count":3,"text":"Move the commercial equipment into staging","actor":"nico"},
      {"type":"talk","site":"north","actor":"nico","text":"Meet Anthony \"DiLeo\" DiLeo at the staging point","lines":[]},
      {"type":"call","site":"north","text":"Check message from The Waste Ninjas (staging)","actor":"rival","lines":[]}
    ]
  },
  {
    id:12,title:"Ninja Ambush",act:3,contact:"nico",region:"Route 590",summary:"Isolated staging preview of mapped gameplay mechanics. The Story Bible scene, dialogue and final locations are not yet implemented.",reward:0,staging:true,
    steps:[
      {"type":"vehicle","site":"dispatch","kind":"pickup","text":"Collect the work rig"},
      {"type":"drive","site":"highway","text":"Drive to the expressway staging checkpoint","limit":100,"minHealth":55},
      {"type":"choice","site":"highway","actor":"rival","text":"Test the conversation choice at the staging point","lines":[],"choices":["Continue staging","Alternate staging response"]},
      {"type":"drive","site":"safe","text":"Get to the rendezvous","limit":110,"minHealth":40},
      {"type":"talk","site":"safe","actor":"nico","text":"Meet Anthony \"DiLeo\" DiLeo at the staging point","lines":[]}
    ]
  },
  {
    id:13,title:"Yard Annihilation",act:3,contact:"hank",region:"Regional scrap-processing compound",summary:"The Story Bible mission is not yet implemented.",reward:0,staging:false,
    steps:[
      {"type":"talk","site":"scrap","actor":"hank","text":"Meet Greg the Plower at the staging point","lines":[]},
      {"type":"vehicle","site":"scrap","kind":"plow","text":"Collect the recovery plow"},
      {"type":"work","site":"scrap","prop":"scrap","count":3,"text":"Recover scattered work equipment","actor":"hank"},
      {"type":"drive","site":"dispatch","text":"Return the equipment to safety","limit":240,"minHealth":50}
    ]
  },
  {
    id:14,title:"Escrow Bleed",act:3,contact:"broker",region:"Downtown",summary:"Isolated staging preview of mapped gameplay mechanics. The Story Bible scene, dialogue and final locations are not yet implemented.",reward:0,staging:true,
    steps:[
      {"type":"call","site":"dispatch","text":"Check message from Pete the Gambler (staging)","actor":"broker","lines":[]},
      {"type":"drive","site":"terminal","text":"Meet the broker","limit":0,"minHealth":0},
      {"type":"talk","site":"terminal","actor":"broker","text":"Meet Pete the Gambler at the staging point","lines":[]},
      {"type":"work","site":"terminal","prop":"documents","count":1,"text":"Collect the disputed account statement"},
      {"type":"talk","site":"terminal","actor":"nico","text":"Meet Anthony \"DiLeo\" DiLeo at the staging point","lines":[]}
    ]
  },
  {
    id:15,title:"The Casino Conduit",act:3,contact:"wes",region:"Parcel 5",summary:"Isolated staging preview of mapped gameplay mechanics. The Story Bible scene, dialogue and final locations are not yet implemented.",reward:180,staging:true,
    steps:[
      {"type":"drive","site":"casino","text":"Arrive at the Parcel 5 exterior staging point","limit":0,"minHealth":0},
      {"type":"talk","site":"casino","actor":"wes","text":"Meet Wilkie at the staging point","lines":[]},
      {"type":"work","site":"casino","prop":"equipment","count":2,"text":"Move the legitimate delivery crates","actor":"wes"},
      {"type":"talk","site":"casino","actor":"wes","text":"Meet Wilkie at the staging point","lines":[]}
    ]
  },
  {
    id:16,title:"Domestic Breach",act:3,contact:"lena",region:"Fairport",summary:"Isolated staging preview of mapped gameplay mechanics. The Story Bible scene, dialogue and final locations are not yet implemented.",reward:0,staging:true,
    steps:[
      {"type":"call","site":"dispatch","text":"Check message from Lauren (staging)","actor":"lena","lines":[]},
      {"type":"drive","site":"safe","text":"Reach the safe rendezvous","limit":120,"minHealth":45},
      {"type":"talk","site":"safe","actor":"lena","text":"Meet Lauren at the staging point","lines":[]},
      {"type":"talk","site":"safe","actor":"rae","text":"Meet Lex at the staging point","lines":[]}
    ]
  },
  {
    id:17,title:"Callahan's Notice",act:4,contact:"brass",region:"Webster and Rochester",summary:"Isolated staging preview of mapped gameplay mechanics. The Story Bible scene, dialogue and final locations are not yet implemented.",reward:0,staging:true,
    steps:[
      {"type":"call","site":"dispatch","text":"Check message from The Buffalo Brass (staging)","actor":"brass","lines":[]},
      {"type":"drive","site":"yard","text":"Reach the vehicle-yard staging point","limit":0,"minHealth":0},
      {"type":"work","site":"yard","prop":"scrap","count":2,"text":"Recover salvageable work equipment","actor":"mick"},
      {"type":"talk","site":"yard","actor":"mick","text":"Meet Mario the Greek at the staging point","lines":[]}
    ]
  },
  {
    id:18,title:"Title Cleanse",act:4,contact:"jules",region:"Downtown and North Street",summary:"The Story Bible mission is not yet implemented.",reward:120,staging:false,
    steps:[
      {"type":"talk","site":"casino","actor":"jules","text":"Meet Christian the Guido at the staging point","lines":[]},
      {"type":"drive","site":"north","text":"Return to the equipment depot","limit":0,"minHealth":0},
      {"type":"work","site":"north","prop":"documents","count":2,"text":"Sort the legitimate delivery records","actor":"nico"},
      {"type":"talk","site":"north","actor":"nico","text":"Meet Anthony \"DiLeo\" DiLeo at the staging point","lines":[]}
    ]
  },
  {
    id:19,title:"The Irondequoit Reckoning",act:4,contact:"nico",region:"Irondequoit",summary:"The Story Bible mission is not yet implemented.",reward:0,staging:false,
    steps:[
      {"type":"drive","site":"estate2","text":"Return to the estate staging site","limit":0,"minHealth":0},
      {"type":"work","site":"estate2","prop":"ledger","count":1,"text":"Recover the remaining story evidence"},
      {"type":"choice","site":"estate2","actor":"brass","text":"Test the conversation choice at the staging point","lines":[],"choices":["Continue staging","Alternate staging response"]},
      {"type":"drive","site":"safe","text":"Regroup safely","limit":0,"minHealth":45}
    ]
  },
  {
    id:20,title:"Highway Interdiction",act:4,contact:"cal",region:"Thruway",summary:"Isolated staging preview of mapped gameplay mechanics. The Story Bible scene, dialogue and final locations are not yet implemented.",reward:0,staging:true,
    steps:[
      {"type":"call","site":"north","text":"Check message from Jimmy (staging)","actor":"cal","lines":[]},
      {"type":"vehicle","site":"north","kind":"van","text":"Collect the equipment hauler"},
      {"type":"drive","site":"highway","text":"Reach the expressway staging checkpoint","limit":215,"minHealth":50},
      {"type":"talk","site":"highway","actor":"noa","text":"Meet Nina at the staging point","lines":[]},
      {"type":"drive","site":"safe","text":"Escort the visitors to safety","limit":120,"minHealth":45}
    ]
  },
  {
    id:21,title:"Cold Storage",act:4,contact:"nico",region:"North Street",summary:"The Story Bible mission is not yet implemented.",reward:0,staging:false,
    steps:[
      {"type":"drive","site":"north","text":"Return to the commercial depot","limit":0,"minHealth":0},
      {"type":"work","site":"north","prop":"equipment","count":2,"text":"Secure the legitimate equipment","actor":"nico"},
      {"type":"call","site":"north","text":"Check message from The Buffalo Brass (staging)","actor":"brass","lines":[]},
      {"type":"talk","site":"north","actor":"nico","text":"Meet Anthony \"DiLeo\" DiLeo at the staging point","lines":[]}
    ]
  },
  {
    id:22,title:"High Roller Protocol",act:5,contact:"wes",region:"Parcel 5",summary:"Isolated staging preview of mapped gameplay mechanics. The Story Bible scene, dialogue and final locations are not yet implemented.",reward:0,staging:true,
    steps:[
      {"type":"drive","site":"casino","text":"Travel to the casino exterior staging point","limit":0,"minHealth":0},
      {"type":"talk","site":"casino","actor":"wes","text":"Meet Wilkie at the staging point","lines":[]},
      {"type":"work","site":"casino","prop":"documents","count":1,"text":"Collect the fictional meeting papers"},
      {"type":"choice","site":"casino","actor":"brass","text":"Test the conversation choice at the staging point","lines":[],"choices":["Continue staging","Alternate staging response"]}
    ]
  },
  {
    id:23,title:"The Subterranean Vault",act:5,contact:"nico",region:"Parcel 5 underground (future set)",summary:"The Story Bible mission is not yet implemented.",reward:0,staging:false,
    steps:[
      {"type":"talk","site":"casino","actor":"nico","text":"Meet Anthony \"DiLeo\" DiLeo at the staging point","lines":[]},
      {"type":"work","site":"casino","prop":"ledger","count":1,"text":"Recover the story ledger"},
      {"type":"work","site":"casino","prop":"documents","count":2,"text":"Recover the disputed story records","actor":"wes"},
      {"type":"drive","site":"safe","text":"Leave the confrontation and return to safety","limit":125,"minHealth":50}
    ]
  },
  {
    id:24,title:"The Inner Loop Run",act:5,contact:"hank",region:"Inner Loop",summary:"Isolated staging preview of mapped gameplay mechanics. The Story Bible scene, dialogue and final locations are not yet implemented.",reward:0,staging:true,
    steps:[
      {"type":"vehicle","site":"north","kind":"van","text":"Collect the white hauler (prototype van)"},
      {"type":"drive","site":"highway","text":"Reach the first expressway staging checkpoint","limit":170,"minHealth":55},
      {"type":"drive","site":"winter","text":"Reach the second road checkpoint","limit":225,"minHealth":45},
      {"type":"drive","site":"finale","text":"Arrive at the final rendezvous","limit":200,"minHealth":35},
      {"type":"talk","site":"finale","actor":"hank","text":"Meet Greg the Plower at the staging point","lines":[]}
    ]
  },
  {
    id:25,title:"Clear Deed, Clean Slate",act:5,contact:"nico",region:"Lake Ontario → Fairport",summary:"Isolated staging preview of mapped gameplay mechanics. The Story Bible scene, dialogue and final locations are not yet implemented.",reward:0,staging:true,
    steps:[
      {"type":"talk","site":"finale","actor":"brass","text":"Meet The Buffalo Brass at the staging point","lines":[]},
      {"type":"choice","site":"finale","actor":"nico","text":"Test the conversation choice at the staging point","lines":[],"choices":["Continue staging","Alternate staging response"]},
      {"type":"vehicle","site":"finale","kind":"pickup","text":"Collect the original blue work rig"},
      {"type":"drive","site":"dispatch","text":"Bring the rig back to the operations staging point","limit":0,"minHealth":45},
      {"type":"talk","site":"dispatch","actor":"lena","text":"Meet Lauren at the staging point","lines":[]}
    ]
  }
]);

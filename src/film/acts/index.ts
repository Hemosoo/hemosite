import type { Man } from "../../blade/man";
import type { PlaceScene } from "../../stage/types";
import type { Act } from "../rig";
import { amazonAct } from "./amazon";
import { contactAct } from "./contact";
import { dunkingAct } from "./dunking";
import { pennAct } from "./penn";
import { pennsoriAct } from "./pennsori";
import { pokerAct } from "./poker";
import { projectsAct } from "./projects";

/** What the sword does in each place, in order. */
export const ACTS: ((p: PlaceScene, man: Man) => Act)[] = [pennAct, amazonAct, projectsAct, pennsoriAct, dunkingAct, pokerAct, contactAct];

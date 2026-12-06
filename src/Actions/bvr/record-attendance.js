const tenSeconds = 10000;
const recentlyCreated = Date.now() - draft.createdAt.getTime() < tenSeconds;
const teamID = recentlyCreated ? draft.content : "";

require("modules/bvr/core/BVR.js");

const team = new Team(teamID);

const submitAttendance = team.takeAttendance();
if (submitAttendance) team.submitAttendance();

export interface CanonicalScenePart {
  name:string;moduleId:string;material:string;role:string;
  w:number;d:number;h:number;x:number;y:number;z:number;rotation:number;
  vertices:number[][]|null;faces:number[][]|null;
}

// Max is Z-up, Three is Y-up. This is a rotation (determinant +1), so winding is preserved.
export function maxPointToThree([x,y,z]:number[]):[number,number,number] {return [x,z,-y];}
export function canonicalMeshData(part:CanonicalScenePart) {
  if(!part.vertices || !part.faces)return null;
  return {positions:part.vertices.flatMap(maxPointToThree),indices:part.faces.flatMap(f=>f.map(index=>index-1))};
}


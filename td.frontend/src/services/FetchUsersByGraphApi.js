import axios from 'axios';
import { loginRequest } from '../authConfig';
import { msalInstance } from '..';

export const getAccessToken = async() =>{
  try{
    const account = msalInstance.getAllAccounts()[0];
    const response = await msalInstance.acquireTokenSilent({
      scopes: loginRequest.scopes,
      account: account
    });
    const accessToken = response.accessToken;
    return accessToken
  }catch(error){
    console.error('Error acquiring access token:', error);
    return null;
  }
}

export const getUsers = async () => {
  try {
    const accessToken = await getAccessToken();
    if(!accessToken){
      alert('No access token available. Please login first.')
      return;
    }
    const graphResponse = await axios.get('https://graph.microsoft.com/v1.0/users?$select=displayName,mail,id', {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });

    // Handle paging to get all users
    let users = graphResponse.data.value;
    let nextLink = graphResponse.data['@odata.nextLink'];

    while (nextLink) {
      const nextResponse = await axios.get(nextLink, {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
      });
      users = users.concat(nextResponse.data.value);
      nextLink = nextResponse.data['@odata.nextLink'];
    }

    return users;

  } catch (error) {
    console.error('Error fetching users:', error);
    return [];
  }
};

export const getUserName = (displayName, graphUsers) => {
  if(graphUsers && graphUsers.length){
    const Name = displayName?.trim().toLowerCase().split(' ')?.filter(u => u && u !== 'dr.' && u !== 'Dr.')
    const user = graphUsers.find(user => {
      const userDisplay = user.displayName?.trim().toLowerCase();
      if(displayName?.trim().toLowerCase() === userDisplay){
        return true;
      }else{
      const userParts = userDisplay.split(' ').filter(u => u);
      const hasCommonPart = userParts.some(item => Name.includes(item.trim()));
      const startsOrEndsMatch = userDisplay.startsWith(Name[0]) && userDisplay.endsWith(Name[Name.length -1]);
      return hasCommonPart && startsOrEndsMatch;
    }
  }
    );
    if(user){
      return user.displayName
    }
  }
  return displayName;
};
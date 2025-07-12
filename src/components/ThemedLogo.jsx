import { Image, useColorScheme } from 'react-native'

// images
import DarkLogo from '../assets/img/logonobg.png'
import LightLogo from '../assets/img/logonobg.png'

const ThemedLogo = ({ style }) => {
  const colorScheme = useColorScheme()
  
  const logo = colorScheme === 'dark' ? DarkLogo : LightLogo

  return (
    <Image source={logo} style={style} />
  )
}

export default ThemedLogo